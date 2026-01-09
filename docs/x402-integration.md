# x402 Integration Guide

NexFlow Pulse supports [x402](https://x402.org) – a protocol for HTTP-native payments using blockchain wallets. This enables AI agents and automated systems to pay for API calls without pre-registration or credit cards.

---

## What is x402?

x402 extends the HTTP `402 Payment Required` status code into a functional payment protocol:

1. **Client** makes an API request
2. **Server** responds with `402` and payment details
3. **Client** signs a payment and retries with proof
4. **Server** verifies payment and fulfills the request

```
┌─────────┐                         ┌─────────┐
│  Agent  │                         │  Pulse  │
└────┬────┘                         └────┬────┘
     │                                   │
     │  POST /v1/pulse/jobs              │
     │──────────────────────────────────▶│
     │                                   │
     │  402 Payment Required             │
     │  X-Payment-Required: {...}        │
     │◀──────────────────────────────────│
     │                                   │
     │  POST /v1/pulse/jobs              │
     │  X-Payment: <signed payment>      │
     │──────────────────────────────────▶│
     │                                   │
     │  201 Created                      │
     │  { job details }                  │
     │◀──────────────────────────────────│
     │                                   │
```

---

## Why x402 for Agents?

Traditional API authentication requires:
- Email signup and verification
- Credit card or billing setup
- API key management and rotation
- Manual approval processes

With x402:
- ✅ **No signup** – Pay directly from a wallet
- ✅ **Instant access** – First request can be paid
- ✅ **Agent-native** – Autonomous systems can self-fund
- ✅ **Micropayments** – Pay per-call, not per-month
- ✅ **Cross-platform** – Same wallet works everywhere

---

## x402 Flow for NexFlow Pulse

### Step 1: Initial Request

Make a request without payment:

```http
POST /v1/pulse/jobs HTTP/1.1
Host: api.nexflowapp.app
Content-Type: application/json

{
  "targetUrl": "https://my-agent.example.com/callback",
  "scheduleType": "interval",
  "intervalSeconds": 60
}
```

### Step 2: Receive Payment Requirements

If payment is required, Pulse responds with `402`:

```http
HTTP/1.1 402 Payment Required
Content-Type: application/json
X-Payment-Required: true

{
  "error": {
    "code": "PAYMENT_REQUIRED",
    "message": "This endpoint requires payment"
  },
  "payment": {
    "version": "x402-v1",
    "network": "base",
    "recipient": "0x1234567890abcdef1234567890abcdef12345678",
    "amount": "1500000000000000",
    "token": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    "tokenSymbol": "USDC",
    "tokenDecimals": 6,
    "displayAmount": "0.0015",
    "expiresAt": "2026-01-09T22:05:00.000Z",
    "memo": "pulse-job-create",
    "payloadHash": "0xabcdef..."
  }
}
```

### Step 3: Sign Payment

The client signs the payment request using their wallet:

```javascript
import { signPayment } from '@nexflow/x402-client';

const payment = await signPayment({
  wallet: agentWallet,
  paymentRequest: response.payment,
});
```

### Step 4: Retry with Payment Proof

```http
POST /v1/pulse/jobs HTTP/1.1
Host: api.nexflowapp.app
Content-Type: application/json
X-Payment: <base64-encoded-signed-payment>

{
  "targetUrl": "https://my-agent.example.com/callback",
  "scheduleType": "interval",
  "intervalSeconds": 60
}
```

### Step 5: Success

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "active",
  ...
}
```

---

## Payment Headers

### Request Headers

| Header | Description |
|--------|-------------|
| `X-Payment` | Base64-encoded signed payment |
| `X-Payment-Version` | Protocol version (optional, defaults to `x402-v1`) |

### Response Headers (402)

| Header | Description |
|--------|-------------|
| `X-Payment-Required` | `true` if payment is needed |
| `X-Payment-Address` | Recipient wallet address |
| `X-Payment-Amount` | Amount in smallest units |
| `X-Payment-Token` | Token contract address |
| `X-Payment-Network` | Blockchain network (e.g., `base`) |

---

## Supported Networks & Tokens

| Network | Token | Contract Address |
|---------|-------|------------------|
| Base | USDC | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
| Base | $VIRTUAL | `0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b` |

---

## Agent Integration Example

Here's how an AI agent might integrate x402 with Pulse:

```typescript
// Example: Agent with x402 support
import { Wallet } from 'ethers';

class PulseClient {
  private wallet: Wallet;
  private baseUrl = 'https://api.nexflowapp.app/v1/pulse';

  constructor(privateKey: string) {
    this.wallet = new Wallet(privateKey);
  }

  async createJob(jobConfig: CreateJobRequest): Promise<PulseJob> {
    // First attempt
    const response = await fetch(`${this.baseUrl}/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jobConfig),
    });

    // Check if payment is required
    if (response.status === 402) {
      const { payment } = await response.json();
      
      // Sign the payment
      const signedPayment = await this.signPayment(payment);
      
      // Retry with payment
      const paidResponse = await fetch(`${this.baseUrl}/jobs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Payment': signedPayment,
        },
        body: JSON.stringify(jobConfig),
      });
      
      return paidResponse.json();
    }

    return response.json();
  }

  private async signPayment(paymentRequest: PaymentRequest): Promise<string> {
    // Sign the payment payload with the agent's wallet
    const message = JSON.stringify({
      recipient: paymentRequest.recipient,
      amount: paymentRequest.amount,
      token: paymentRequest.token,
      network: paymentRequest.network,
      memo: paymentRequest.memo,
      payloadHash: paymentRequest.payloadHash,
      expiresAt: paymentRequest.expiresAt,
    });

    const signature = await this.wallet.signMessage(message);
    
    return Buffer.from(JSON.stringify({
      signature,
      signer: this.wallet.address,
      ...paymentRequest,
    })).toString('base64');
  }
}
```

---

## Pricing Tiers

x402-authenticated requests may have different pricing:

| Tier | Authentication | Price per Execution |
|------|----------------|---------------------|
| Standard | API Key | $0.0015 USDC |
| x402 | Wallet Payment | $0.0015 USDC |
| Volume | API Key + Volume Discount | Negotiated |

---

## Virtuals Protocol ACP Integration

NexFlow Pulse also integrates with [Virtuals Protocol ACP](https://virtuals.io/protocol) for agent-to-agent task markets.

### How It Works

1. **Butler agent** requests a scheduling task from NexFlow agent
2. **NexFlow agent** accepts the job and receives ACP payment in escrow
3. **NexFlow agent** creates a Pulse job internally
4. **Job executes** at the scheduled time
5. **NexFlow agent** delivers proof of completion
6. **Escrow releases** payment to NexFlow

```
┌──────────┐       ┌──────────────┐       ┌─────────┐
│  Butler  │       │   NexFlow    │       │  Pulse  │
│  Agent   │       │   Agent      │       │  API    │
└────┬─────┘       └──────┬───────┘       └────┬────┘
     │                    │                    │
     │  ACP: Request      │                    │
     │  schedule task     │                    │
     │───────────────────▶│                    │
     │                    │                    │
     │  ACP: Accept       │                    │
     │  (escrow locked)   │                    │
     │◀───────────────────│                    │
     │                    │                    │
     │                    │  Create Pulse job  │
     │                    │───────────────────▶│
     │                    │                    │
     │                    │  Job ID            │
     │                    │◀───────────────────│
     │                    │                    │
     │                    │    ... time ...    │
     │                    │                    │
     │                    │  Execute callback  │
     │                    │◀───────────────────│
     │                    │                    │
     │  ACP: Deliver      │                    │
     │  (proof of         │                    │
     │   execution)       │                    │
     │◀───────────────────│                    │
     │                    │                    │
     │  ACP: Complete     │                    │
     │  (escrow released) │                    │
     │───────────────────▶│                    │
     │                    │                    │
```

---

## Security Considerations

### For API Providers (NexFlow)

- **Verify signatures** using the signer's public address
- **Check expiration** to prevent replay attacks
- **Validate payload hash** matches the request
- **Confirm on-chain** for high-value transactions

### For Agents (Clients)

- **Protect private keys** – Use secure key management
- **Verify recipients** – Check payment addresses before signing
- **Monitor spending** – Set transaction limits
- **Use testnets** – Test integration with Base Sepolia first

---

## Testing x402 Integration

### Base Sepolia Testnet

For testing, use Base Sepolia:

```
Network: base-sepolia
RPC: https://sepolia.base.org
Test USDC: (faucet available)
```

### Mock Mode

NexFlow Pulse supports a mock x402 mode for development:

```http
X-Payment: mock-payment-for-testing
```

This header is only accepted in development/staging environments.

---

## Further Reading

- [x402 Protocol Specification](https://x402.org/spec)
- [Virtuals Protocol ACP Documentation](https://docs.virtuals.io/acp)
- [EIP-402 Proposal](https://eips.ethereum.org/EIPS/eip-402)
- [Base Network Documentation](https://docs.base.org)
