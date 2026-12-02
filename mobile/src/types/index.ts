export type Role = "CUSTOMER" | "AGENT" | "ADMIN";
export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}
export interface Session {
  user: User;
  token: string;
}
export interface Point {
  latitude: number;
  longitude: number;
}
export interface Order {
  id: number;
  customerId: number;
  agentId: number | null;
  item: string;
  address: string;
  amount: number;
  currency: string;
  status: "CREATED" | "PAID" | "ASSIGNED" | "DELIVERED";
  createdAt: string;
  latitude: number | null;
  longitude: number | null;
  locationAt: number | null;
  onWayAt?: string | null;
}
