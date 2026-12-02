import React from "react";
import { Text } from "react-native";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { AuthForm } from "../src/components/AuthForm";
import { RoleGuard } from "../src/auth/RoleGuard";
import { OrderListView } from "../src/components/OrderList";
import { useSession } from "../src/auth/SessionProvider";
import type { Order } from "../src/types";
import { DeliveryProgress } from '../src/components/DeliveryProgress';
test('delivery progress distinguishes waiting, assigned, on the way and delivered', () => {
  const {rerender} = render(<DeliveryProgress order={{status:'PAID'}}/>);
  expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(0);
  rerender(<DeliveryProgress order={{status:'ASSIGNED'}}/>);
  expect(screen.getByRole('progressbar').props.accessibilityValue.text).toBe('Agent assigned');
  rerender(<DeliveryProgress order={{status:'ASSIGNED',onWayAt:'2026-12-02 12:00:00'}}/>);
  expect(screen.getByRole('progressbar').props.accessibilityValue.text).toBe('Agent is on the way');
  rerender(<DeliveryProgress order={{status:'DELIVERED'}}/>);
  expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(3);
});
jest.mock("../src/auth/SessionProvider", () => ({ useSession: jest.fn() }));
const mockSession = jest.mocked(useSession);
const authenticate = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  mockSession.mockReturnValue({
    session: null,
    loading: false,
    bootstrapError: "",
    retry: jest.fn(),
    authenticate,
    logout: jest.fn(),
    api: jest.fn(),
  });
});
test("rendered login validates fields before sending a request", async () => {
  render(<AuthForm />);
  fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  expect(screen.getByRole("alert")).toHaveTextContent(/Enter a valid email/);
  expect(authenticate).not.toHaveBeenCalled();
  fireEvent.changeText(screen.getByLabelText("Email"), "customer@example.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "test-password");
  fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() =>
    expect(authenticate).toHaveBeenCalledWith(
      "login",
      expect.objectContaining({ email: "customer@example.com" }),
    ),
  );
});
test("login sections send the selected role and keep signup for customers", async () => {
  render(<AuthForm />);
  expect(
    screen.getByRole("tab", { name: "Customer", selected: true }),
  ).toBeTruthy();
  fireEvent.press(screen.getByRole("tab", { name: "Agent" }));
  expect(screen.queryByText("New here? Create an account")).toBeNull();
  fireEvent.changeText(screen.getByLabelText("Email"), "agent@gmail.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "12345678");
  fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() =>
    expect(authenticate).toHaveBeenCalledWith(
      "login",
      expect.objectContaining({ role: "AGENT" }),
    ),
  );
});
test("guard redirects signed-out users and wrong roles before rendering private content", () => {
  const { rerender } = render(
    <RoleGuard role="AGENT">
      <Text>Private agent screen</Text>
    </RoleGuard>,
  );
  expect(screen.getByText("Redirect: /(auth)/login")).toBeTruthy();
  expect(screen.queryByText("Private agent screen")).toBeNull();
  mockSession.mockReturnValue({
    ...mockSession(),
    session: {
      token: "test",
      user: {
        id: 1,
        name: "Customer",
        email: "c@test.local",
        role: "CUSTOMER",
      },
    },
  });
  rerender(
    <RoleGuard role="AGENT">
      <Text>Private agent screen</Text>
    </RoleGuard>,
  );
  expect(screen.getByText("Redirect: /(customer)/orders")).toBeTruthy();
  mockSession.mockReturnValue({
    ...mockSession(),
    session: {
      token: "test",
      user: { id: 2, name: "Agent", email: "a@test.local", role: "AGENT" },
    },
  });
  rerender(
    <RoleGuard role="AGENT">
      <Text>Private agent screen</Text>
    </RoleGuard>,
  );
  expect(screen.getByText("Private agent screen")).toBeTruthy();
});
test("order list shows loading, empty, populated and retry states", () => {
  const refresh = jest.fn();
  const onSelect = jest.fn();
  const props = {
    orders: [] as Order[],
    loading: true,
    error: "",
    refresh,
    onSelect,
  };
  const { rerender } = render(<OrderListView {...props} />);
  expect(screen.getByLabelText("Loading")).toBeTruthy();
  rerender(<OrderListView {...props} loading={false} />);
  expect(screen.getByText("No orders yet.")).toBeTruthy();
  const order: Order = {
    id: 9,
    item: "Books",
    address: "Campus road",
    status: "PAID",
    amount: 19900,
    currency: "inr",
    customerId: 1,
    agentId: null,
    createdAt: "",
    latitude: null,
    longitude: null,
    locationAt: null,
  };
  rerender(<OrderListView {...props} loading={false} orders={[order]} />);
  fireEvent.press(screen.getByRole("button", { name: "Order 9: Books" }));
  expect(onSelect).toHaveBeenCalledWith(9);
  rerender(<OrderListView {...props} loading={false} error="Offline" />);
  fireEvent.press(screen.getByRole("button", { name: "Retry" }));
  expect(refresh).toHaveBeenCalled();
});
