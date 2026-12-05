// PART 1 broker: the built-in simulation.
// The paper-trading engine itself lives in services/order.js (matching, wallet, ledger, portfolio).
// This object only tells the rest of the app "we are NOT talking to a real exchange".
export const paperBroker = {
  name: 'paper',
  isLive: false,
};
