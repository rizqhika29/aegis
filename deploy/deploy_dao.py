"""Deploy DaoGuard to a GenLayer network.

Usage:
    python deploy/deploy_dao.py --network localnet --name "My DAO"
    python deploy/deploy_dao.py --network testnet_bradbury --name "My DAO" --json

The private key is read from GENLAYER_PRIVATE_KEY (or ACCOUNT_PRIVATE_KEY) in
the environment or .env. Never commit it.
"""

from __future__ import annotations

import argparse
import json
import os
import pathlib
import sys

from dotenv import load_dotenv

from genlayer_py import create_account, create_client
from genlayer_py.chains import (
    localnet,
    studionet,
    testnet_bradbury,
    testnet_clarke,
)

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTRACT = ROOT / "contracts" / "dao_guard.py"

NETWORKS = {
    "localnet": localnet,
    "studionet": studionet,
    "testnet_bradbury": testnet_bradbury,
    "testnet_clarke": testnet_clarke,
}

EXIT_OK = 0
EXIT_USAGE = 2
EXIT_TX = 1


def _private_key() -> str:
    key = os.environ.get("GENLAYER_PRIVATE_KEY") or os.environ.get("ACCOUNT_PRIVATE_KEY")
    if not key:
        raise SystemExit(
            "GENLAYER_PRIVATE_KEY is not set. Copy .env.example to .env and add a key."
        )
    return key if key.startswith("0x") else "0x" + key


def _receipt_status(receipt: dict) -> str:
    status = receipt.get("status_name") or receipt.get("status") or ""
    return str(status).upper()


def main(argv: list[str] | None = None) -> int:
    load_dotenv(ROOT / ".env")

    parser = argparse.ArgumentParser(description="Deploy the DAO Guard contract.")
    parser.add_argument(
        "--network",
        default=os.environ.get("GENLAYER_NETWORK", "localnet"),
        choices=sorted(NETWORKS),
    )
    parser.add_argument("--name", default="DAO Guard", help="DAO name stored on-chain")
    parser.add_argument(
        "--title", default="Founding Charter", help="Constitution title stored on-chain"
    )
    parser.add_argument(
        "--json", action="store_true", help="Print a JSON result instead of text"
    )
    args = parser.parse_args(argv)

    code = CONTRACT.read_text(encoding="utf-8")
    chain = NETWORKS[args.network]
    account = create_account(private_key=_private_key())
    client = create_client(chain=chain, account=account)

    tx_hash = client.deploy_contract(
        code=code,
        account=account,
        args=[args.name, args.title],
    )
    receipt = client.wait_for_transaction_receipt(tx_hash, wait_until="finalized")
    status = _receipt_status(receipt)
    address = receipt.get("contract_address") or receipt.get("recipient") or ""

    result = {
        "network": args.network,
        "transaction": tx_hash,
        "status": status,
        "address": address,
    }
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(f"network:   {args.network}")
        print(f"tx:        {tx_hash}")
        print(f"status:    {status}")
        print(f"address:   {address}")

    if status != "FINALIZED" or not address:
        print("deploy did not finalize with a contract address", file=sys.stderr)
        return EXIT_TX
    return EXIT_OK


if __name__ == "__main__":
    sys.exit(main())
