export type Role = "CUSTOMER" | "AGENT" | "ADMIN";
export type Status = "CREATED" | "PAID" | "ASSIGNED" | "DELIVERED";
export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}
export interface UserRow extends User {
  password: string;
}
export interface Point {
  latitude: number;
  longitude: number;
  timestamp: number;
}
export interface Order {
  id: number;
  customerId: number;
  agentId: number | null;
  item: string;
  address: string;
  amount: number;
  currency: string;
  status: Status;
  createdAt: string;
  paymentIntent: string | null;
  latitude: number | null;
  longitude: number | null;
  locationAt: number | null;
  onWayAt?: string | null;
}
