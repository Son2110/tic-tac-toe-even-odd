# Distributed Tic-Tac-Toe Game

A real-time multiplayer tic-tac-toe game built with React and WebSockets, demonstrating distributed systems concepts including server authority and operational transforms.

## Game Rules

- **Setup**: 5x5 board with all squares starting at 0
- **Players**: First player is "Odd Player", second is "Even Player"
- **Gameplay**: 
  - Click any square to increment its number by 1
  - Both players can click any square at any time (no turns!)
  - Multiple clicks on the same square keep incrementing it
- **Winning**: 
  - Odd Player wins with any row, column, or diagonal of all 5 odd numbers
  - Even Player wins with any row, column, or diagonal of all 5 even numbers
- **Strategy**: Fight over the same squares to keep them in your favor!

## Distributed Systems Concepts

### Server Authority
- The server maintains the single source of truth
- All moves are validated and processed on the server
- Clients wait for server confirmation before updating UI

### Operational Transforms  
- Multiple simultaneous moves are handled correctly
- Operations (increments) are applied in order by the server
- Both clicks count when players click simultaneously

### Real-time Synchronization
- WebSocket communication for instant updates
- All connected clients see moves immediately
- Connection status monitoring

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Installation

1. **Clone and navigate to the project**
   ```bash
   cd tic-tac-toe
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the game (server + client)**
   ```bash
   # Terminal 1 - Start WebSocket server
   npm run server
   
   # Terminal 2 - Start React client  
   npm start
   ```

4. **Open the game**
   - Client runs at: http://localhost:3000
   - Server runs at: ws://localhost:8080
   - Open multiple browser windows to play!

## Available Scripts

- `npm start` - Start React development server
- `npm run server` - Start WebSocket server only

## How to Play

1. **Wait for Connection**: You'll see "Waiting for opponent..." until both players join
2. **Start Playing**: Once connected, click any square to increment it
3. **Strategy**: Try to get 5 odd/even numbers in a line while blocking your opponent
4. **Win**: Get any row, column, or diagonal of your number type (odd/even)
5. **Reset**: Click "Reset Game" to start over

## Technical Architecture

### Client (React)
- Real-time WebSocket connection
- Responsive game board with visual feedback
- Connection status monitoring
- Game state synchronization

### Server (Node.js + WebSockets)
- Authoritative game state management
- Move validation and processing
- Real-time broadcasting to all clients
- Win condition detection
- Connection handling

### Communication Protocol
```javascript
// Client → Server: Player makes a move
{
  type: 'INCREMENT',
  square: [row, col]
}

// Server → All Clients: Board update
{
  type: 'UPDATE', 
  square: [row, col],
  value: newValue,
  board: updatedBoard
}

// Server → All Clients: Game over
{
  type: 'GAME_OVER',
  winner: 'ODD' | 'EVEN' | 'DISCONNECTED',
  winningLine: [startRow, startCol, endRow, endCol]
}
```

## Features

- ✅ Real-time multiplayer gameplay
- ✅ Server authority with conflict resolution  
- ✅ Visual win condition highlighting
- ✅ Connection status indicators
- ✅ Responsive design for mobile/desktop
- ✅ Game reset functionality
- ✅ Player disconnect handling
- ✅ Automatic reconnection attempts

## Learning Outcomes

This game demonstrates key distributed systems concepts:
- **Consistency**: Server maintains single source of truth
- **Availability**: Game continues with connection issues  
- **Partition Tolerance**: Handles network disconnections
- **Event Ordering**: Operations applied in server-determined sequence
- **State Synchronization**: All clients stay in sync
- **Conflict Resolution**: Simultaneous moves handled correctly

