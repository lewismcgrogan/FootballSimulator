# ⚽ Football Match Simulator

A full-stack football match simulation engine that models matches at the **shot level** using expected goals (xG), tactical inputs, and team strength.

The goal of this project was to build something **fun to use**, **technically solid**, and **realistic**, while demonstrating full-stack development, probabilistic modelling, and clean UI design.

---

## 🔴 Features

- **Shot-by-shot match simulation**
  - Every match is simulated as individual shot events
  - Goals are decided probabilistically from xG (not hard-coded scores)

- **Tactical inputs**
  - Formation, pressing, line height, tempo, directness, width
  - Tactics influence possession, shot volume, chance quality, and transitions

- **Team strength editor**
  - Edit teams in the UI using **Attack / Midfield / Defence ratings out of 10**
  - Ratings are persisted to the backend and used in simulations

- **Realistic football outputs**
  - xG distributions mirror real football (most games ~0.8–2.0 xG)
  - Score effects, home advantage, red cards, and late pressure included

- **Detailed match timeline**
  - Shots, goals, and cards with timestamps and xG values

- **Polished UI**
  - Red-themed modern interface
  - Responsive layout
  - Clear KPIs and match insights

---

## 🧠 Why this project?

I wanted to build something that:
- Was **not a tutorial clone**
- Combined **data modelling**, **logic**, and **UI**
- Reflected how football is actually analysed (xG ≠ goals)


---

## 🛠 Tech Stack

### Frontend
- **React** (Vite)
- **TypeScript**
- Custom CSS (no UI frameworks)

### Backend
- **Node.js**
- **Express**
- **TypeScript**
- **Prisma ORM**
- **SQLite** (for local development)

---


---

## ▶️ Running the project locally

### Prerequisites
- Node.js (v18+ recommended)
- npm

---

### Install dependencies

```bash
cd football-sim-backend
npm install

cd ../football-sim-frontend
npm install