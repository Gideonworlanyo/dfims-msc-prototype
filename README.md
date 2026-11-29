# Digital Fleet Inspection and Maintenance Monitoring System (DFIMS)

A web-based prototype for **Digital Fleet Inspection and Maintenance Monitoring System (DFIMS)** developed as part of an MSc Mechanical Engineering research study on commercial fleet maintenance, reliability, and roadworthiness compliance in Ghana (aligned with **GS 806:2018** and DVLA inspection workflows).

---

## Overview

Commercial fleet operators in Ghana face intermittent highway cellular connectivity, mixed vehicle duty cycles, and workshop bay constraints. This prototype demonstrates an integrated, software-driven maintenance workflow across a 20-vehicle heterogeneous fleet (`VH-001` to `VH-020`) over a 30-day evaluation window:

1. **Offline-First eDVIR & Synchronization:** Local inspection queuing with unique inspection IDs (`dvir_id`) and idempotent batch reconciliation upon reconnection.
2. **Multi-Subsystem Degradation Modeling:** Physics-informed wear tracking across four critical subsystems:
   - Brake pad friction thickness ($\text{mm}$)
   - Wheel/drivetrain bearing vibration RMS ($\text{mm/s}$)
   - Engine oil pressure ($\text{psi}$)
   - Tyre tread depth ($\text{mm}$) and inflation pressure ($\text{psi}$)
3. **Hybrid RUL Estimation & Anomaly Detection:** Conservative Remaining Useful Life (RUL) bounds combined with anomaly scoring and deterministic engineering diagnostic rules.
4. **Constraint-Aware Maintenance Scheduling:** Rolling 14-day maintenance planning under workshop bay limits ($B_{\max} = 3$), daily mechanic labor capacity ($40\text{ h/day}$), weekly inspection rules, and minimum daily fleet availability ($\ge 15\text{ of }20$ vehicles).

---

## Repository Structure

```text
├── src/                         # Application source code (TypeScript / React UI & logic)
├── index.html                   # Web application entry point
├── package.json                 # Project dependencies and build scripts
├── tsconfig.json                # TypeScript compiler configuration
├── vite.config.ts               # Vite bundler configuration
├── .env.example                 # Environment variable template
└── firebase-applet-config.json  # Client configuration
