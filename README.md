# Immutable Patient Consent Ledger for Medical Research

## Project Overview

The Immutable Patient Consent Ledger for Medical Research is a decentralized application built on the Stacks blockchain that provides a secure, transparent, and auditable system for managing patient consent for medical research participation. The system leverages Clarity smart contracts to ensure immutability, security, and compliance with medical data privacy regulations.

This system addresses critical challenges in medical research institutions:
- Centralized systems create single points of failure
- Consent records lack transparency and auditability
- Data breaches risk patient privacy
- Compliance with regulations (HIPAA, GDPR) is complex
- Consent revocation tracking is often inadequate

## Key Features

- **Immutable Storage**: Consent records stored permanently on the Stacks blockchain
- **Transparent Audit Trail**: Complete history of all consent actions
- **Patient Control**: Patients manage their consent lifecycle
- **Regulatory Compliance**: Automated compliance with medical data privacy regulations
- **Secure Access Control**: Role-based permissions for patients and institutions
- **Granular Permissions**: Consent management by study and institution

## Technology Stack

- **Blockchain Platform**: Stacks blockchain with Bitcoin-level security
- **Smart Contract Language**: Clarity (decidable, secure by design)
- **Development Framework**: Clarinet SDK for local development and testing
- **Testing Framework**: Vitest with Clarinet environment
- **TypeScript**: For frontend and testing utilities
- **Devnet Configuration**: Local development environment setup

## Project Structure

```
.
├── contracts/                 # Clarity smart contracts (to be implemented)
├── tests/                     # Unit and integration tests (to be implemented)
├── settings/
│   └── Devnet.toml           # Development network configuration
├── Clarinet.toml             # Project configuration
├── package.json              # Node.js dependencies and scripts
├── tsconfig.json             # TypeScript configuration
├── vitest.config.js          # Vitest testing configuration
└── README.md                 # Project documentation
```

## Prerequisites

Before you begin, ensure you have the following installed:

- Node.js (version 18 or higher)
- npm (Node Package Manager)
- Clarinet CLI (Stacks development tool)

To install Clarinet, follow the official installation guide:
```bash
# For macOS/Linux
curl -L https://github.com/hirosystems/clarinet/releases/latest/download/clarinet-linux-x64-glibc.tar.gz | tar -xz
chmod +x ./clarinet
mv ./clarinet /usr/local/bin

# For Windows
# Download the latest release from https://github.com/hirosystems/clarinet/releases
```

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd Immutable-Patient-Consent-Ledger-for-Medical-Research
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Verify the installation:
   ```bash
   clarinet --version
   ```

## Configuration

The project uses several configuration files:

### Clarinet.toml
Main project configuration file that defines:
- Project metadata
- Contract definitions (to be added)
- Analysis settings

### settings/Devnet.toml
Development network configuration including:
- Pre-configured accounts with test STX tokens
- Network settings for local development
- Stacking orders for testing

### package.json
Node.js project configuration with:
- Dependencies: `@hirosystems/clarinet-sdk`, `@stacks/transactions`, `vitest`
- Scripts for testing and development

## Usage

### Running Tests

To run the test suite:
```bash
npm test
```

To run tests with coverage and cost reports:
```bash
npm run test:report
```

To watch for file changes and automatically run tests:
```bash
npm run test:watch
```

### Local Development

Start a local development network:
```bash
clarinet devnet start
```

This command will:
- Start a local Stacks node
- Deploy contracts to the local network
- Provide access to pre-configured accounts

### Smart Contract Development

To check contract syntax and validity:
```bash
clarinet check
```

To interact with contracts in a REPL environment:
```bash
clarinet console
```

## Smart Contract Architecture

The system is designed with the following core contracts (to be implemented):

### ConsentManager.clar
Primary contract managing consent records with functions for:
- Creating and recording patient consent
- Revoking consent with timestamp logging
- Querying consent status
- Managing consent expiration

### PatientRegistry.clar
Patient identity and access management:
- Patient registration and verification
- Public key management
- Identity validation

### ResearchInstitution.clar
Institution registration and verification:
- Institution registration
- Study metadata management
- Verification status tracking

### AuditTrail.clar
Comprehensive logging of all system activities:
- Immutable audit records
- Event logging for compliance
- Activity monitoring

## Development Workflow

1. **Write Contracts**: Develop Clarity smart contracts in the `contracts/` directory
2. **Validate Syntax**: Use `clarinet check` to validate contract syntax
3. **Write Tests**: Create unit tests in the `tests/` directory
4. **Run Tests**: Execute tests using `npm test`
5. **Local Deployment**: Deploy to devnet using `clarinet devnet start`
6. **Iterate**: Refine contracts and tests based on results

## Testing

The project uses Vitest with Clarinet SDK for testing:

- Unit tests for individual contract functions
- Integration tests for cross-contract interactions
- Scenario tests for multi-user workflows
- Property-based tests for complex logic validation

Test files should be placed in the `tests/` directory with the naming convention `<contract-name>.test.ts`.

Example test structure:
```typescript
import { describe, it, expect } from 'vitest';
import { Cl } from '@stacks/transactions';

describe('consent-manager', () => {
  it('allows patients to give consent', () => {
    // Test implementation
  });
});
```

## Contributing

We welcome contributions to the Immutable Patient Consent Ledger project. To contribute:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a pull request

Please ensure your code follows the project's coding standards and includes appropriate tests.

### Coding Standards

- Follow Clarity best practices for smart contract development
- Use descriptive variable and function names
- Include comprehensive comments for complex logic
- Write unit tests for all new functionality
- Adhere to the existing code style and structure

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Additional Resources

- [Stacks Documentation](https://docs.stacks.co)
- [Clarity Language Reference](https://docs.stacks.co/docs/write-smart-contracts/clarity-language)
- [Clarinet Documentation](https://docs.hiro.so/clarinet)
- [Stacks Blockchain API](https://docs.hiro.so/api)

## Support

For support, please open an issue on the GitHub repository or contact the development team.