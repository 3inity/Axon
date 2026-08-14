// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title AxonMarketplace
/// @notice An on-chain marketplace for autonomous AI agents, in the spirit
/// of Virtuals Protocol and Autonolas (Olas Network): an agent operator
/// registers an agent as an economic actor, users pay into escrow to
/// subscribe to its service for a period, and a designated attestor
/// (standing in for the operator's own delivery pipeline, or an oracle
/// watching it) confirms the period was delivered, releasing the escrowed
/// payment and updating the agent's on-chain track record. No AI inference
/// happens on-chain — same as every real agent-economy platform — but the
/// payment, accountability, and reputation trail all do.
///
/// Trust mechanic: if an attestor never confirms delivery, the subscriber
/// can reclaim their payment after the period plus a grace window elapses.
/// This means an agent operator can't collect payment and simply never
/// deliver — unlike a typical off-chain SaaS billing relationship.
contract AxonMarketplace is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable asset;

    uint256 public constant REFUND_GRACE_PERIOD = 3 days;
    uint256 public constant MIN_PERIOD_DURATION = 1 hours;

    enum SubStatus {
        Active,
        Completed,
        Refunded
    }

    struct Agent {
        address operator;
        address attestor;
        string name;
        string metadataURI;
        uint256 pricePerPeriod;
        uint256 periodDuration;
        uint256 subscriberCount;
        uint256 completedPeriods;
        uint256 totalRevenue;
        bool active;
    }

    struct Subscription {
        uint256 agentId;
        address subscriber;
        uint256 amount;
        uint256 purchasedAt;
        uint256 deadline;
        SubStatus status;
    }

    uint256 public agentCount;
    uint256 public subscriptionCount;

    mapping(uint256 => Agent) public agents;
    mapping(uint256 => Subscription) public subscriptions;

    event AgentRegistered(uint256 indexed agentId, address indexed operator, string name, uint256 pricePerPeriod, uint256 periodDuration);
    event AgentUpdated(uint256 indexed agentId, bool active);
    event AttestorUpdated(uint256 indexed agentId, address indexed attestor);
    event Subscribed(uint256 indexed subscriptionId, uint256 indexed agentId, address indexed subscriber, uint256 amount, uint256 deadline);
    event SubscriptionCompleted(uint256 indexed subscriptionId, uint256 indexed agentId, address indexed operator, uint256 amount);
    event SubscriptionRefunded(uint256 indexed subscriptionId, uint256 indexed agentId, address indexed subscriber, uint256 amount);

    constructor(address asset_) {
        require(asset_ != address(0), "Axon: zero asset");
        asset = IERC20(asset_);
    }

    modifier onlyOperator(uint256 agentId) {
        require(agents[agentId].operator == msg.sender, "Axon: not operator");
        _;
    }

    /// @notice Permissionless — anyone can list an agent, exactly like
    /// anyone can deploy an agent token on Virtuals Protocol. The market
    /// (subscriber count, completion rate) is what separates real agents
    /// from noise, not a gatekeeper.
    function registerAgent(
        string calldata name,
        string calldata metadataURI,
        uint256 pricePerPeriod,
        uint256 periodDuration,
        address attestor
    ) external returns (uint256 agentId) {
        require(bytes(name).length > 0, "Axon: empty name");
        require(pricePerPeriod > 0, "Axon: zero price");
        require(periodDuration >= MIN_PERIOD_DURATION, "Axon: period too short");
        require(attestor != address(0), "Axon: zero attestor");

        agentId = agentCount++;
        agents[agentId] = Agent({
            operator: msg.sender,
            attestor: attestor,
            name: name,
            metadataURI: metadataURI,
            pricePerPeriod: pricePerPeriod,
            periodDuration: periodDuration,
            subscriberCount: 0,
            completedPeriods: 0,
            totalRevenue: 0,
            active: true
        });

        emit AgentRegistered(agentId, msg.sender, name, pricePerPeriod, periodDuration);
    }

    function setActive(uint256 agentId, bool active) external onlyOperator(agentId) {
        agents[agentId].active = active;
        emit AgentUpdated(agentId, active);
    }

    function setAttestor(uint256 agentId, address attestor) external onlyOperator(agentId) {
        require(attestor != address(0), "Axon: zero attestor");
        agents[agentId].attestor = attestor;
        emit AttestorUpdated(agentId, attestor);
    }

    /// @notice Pay into escrow for one period of an agent's service.
    function subscribe(uint256 agentId) external nonReentrant returns (uint256 subscriptionId) {
        Agent storage agent = agents[agentId];
        require(agent.operator != address(0), "Axon: unknown agent");
        require(agent.active, "Axon: agent inactive");

        uint256 amount = agent.pricePerPeriod;
        asset.safeTransferFrom(msg.sender, address(this), amount);

        subscriptionId = subscriptionCount++;
        uint256 deadline = block.timestamp + agent.periodDuration + REFUND_GRACE_PERIOD;
        subscriptions[subscriptionId] = Subscription({
            agentId: agentId,
            subscriber: msg.sender,
            amount: amount,
            purchasedAt: block.timestamp,
            deadline: deadline,
            status: SubStatus.Active
        });

        agent.subscriberCount += 1;

        emit Subscribed(subscriptionId, agentId, msg.sender, amount, deadline);
    }

    /// @notice Called by the agent's attestor to confirm the subscribed
    /// period was delivered, releasing escrow to the operator and bumping
    /// the agent's on-chain track record.
    function completeSubscription(uint256 subscriptionId) external nonReentrant {
        Subscription storage sub = subscriptions[subscriptionId];
        require(sub.subscriber != address(0), "Axon: unknown subscription");
        require(sub.status == SubStatus.Active, "Axon: not active");

        Agent storage agent = agents[sub.agentId];
        require(msg.sender == agent.attestor, "Axon: not attestor");

        sub.status = SubStatus.Completed;
        agent.completedPeriods += 1;
        agent.totalRevenue += sub.amount;

        asset.safeTransfer(agent.operator, sub.amount);

        emit SubscriptionCompleted(subscriptionId, sub.agentId, agent.operator, sub.amount);
    }

    /// @notice If the attestor never confirms delivery within the period
    /// plus grace window, the subscriber can reclaim their payment
    /// unilaterally — the accountability mechanic that makes this more
    /// than a normal prepaid subscription.
    function claimRefund(uint256 subscriptionId) external nonReentrant {
        Subscription storage sub = subscriptions[subscriptionId];
        require(sub.subscriber == msg.sender, "Axon: not subscriber");
        require(sub.status == SubStatus.Active, "Axon: not active");
        require(block.timestamp > sub.deadline, "Axon: too early");

        sub.status = SubStatus.Refunded;
        asset.safeTransfer(msg.sender, sub.amount);

        emit SubscriptionRefunded(subscriptionId, sub.agentId, msg.sender, sub.amount);
    }

    function getAgent(uint256 agentId) external view returns (Agent memory) {
        return agents[agentId];
    }

    function getSubscription(uint256 subscriptionId) external view returns (Subscription memory) {
        return subscriptions[subscriptionId];
    }

    /// @notice Completion rate in basis points (0-10000), a simple public
    /// reputation signal derived purely from on-chain history.
    function completionRateBps(uint256 agentId) external view returns (uint256) {
        Agent storage agent = agents[agentId];
        if (agent.subscriberCount == 0) return 0;
        return (agent.completedPeriods * 10_000) / agent.subscriberCount;
    }
}
