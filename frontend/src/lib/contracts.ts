import { Contract, type ContractRunner } from 'ethers';
import { ASSET_ABI, MARKETPLACE_ABI } from '@/lib/constants';

export function getAsset(runner: ContractRunner, address: string) {
  return new Contract(address, [...ASSET_ABI], runner);
}

export function getMarketplace(runner: ContractRunner, address: string) {
  return new Contract(address, [...MARKETPLACE_ABI], runner);
}
