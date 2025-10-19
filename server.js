const WebSocket = require("ws");

class GameServer {
  constructor() {
    this.server = new WebSocket.Server({ port: 8080 });
    this.gameState = {
      board: Array(5)
        .fill()
        .map(() => Array(5).fill(0)),
      players: [],
      currentGame: null,
      gameOver: false,
      winner: null,
      winningLine: null,
      clickCounts: { ODD: 0, EVEN: 0 },
      newGameRequest: {
        requestedBy: null,
        pending: false,
        approvedBy: [],
      },
    };

    this.server.on("connection", (ws) => {
      this.handleConnection(ws);
    });

    console.log("Game Server running on port 8080");
    console.log("Server initialized. Players: 0/2");

    // Add periodic status logging
    setInterval(() => {
      console.log(
        `Server Status - Active connections: ${this.gameState.players.length}/2`
      );
    }, 30000); // Log every 30 seconds

    // Add periodic cleanup for dead connections
    setInterval(() => {
      this.cleanupDeadConnections();
    }, 10000); // Cleanup every 10 seconds
  }

  handleConnection(ws) {
    const timestamp = new Date().toLocaleTimeString();

    // Clean up any dead connections first
    this.cleanupDeadConnections();

    console.log(
      `[${timestamp}] New client connected. Current players after cleanup:`,
      this.gameState.players.length
    );

    // Check if we already have 2 players
    if (this.gameState.players.length >= 2) {
      console.log("Game is full! Rejecting connection.");
      this.sendToClient(ws, {
        type: "GAME_FULL",
        message: "Game is already full. Please wait or try another room.",
      });
      ws.close(1000, "Game is full");
      return;
    }

    // Smart player ID assignment - check which IDs are available
    const existingPlayerIds = this.gameState.players.map((p) => p.playerId);
    let playerId;

    if (!existingPlayerIds.includes("ODD")) {
      playerId = "ODD";
    } else if (!existingPlayerIds.includes("EVEN")) {
      playerId = "EVEN";
    } else {
      console.error("ERROR: Both player slots seem occupied!");
      playerId = "UNKNOWN";
    }

    // Add player with clientId placeholder
    this.gameState.players.push({ ws, playerId, clientId: null });

    console.log(
      `Player assigned as: ${playerId}. Total players: ${this.gameState.players.length}`
    );

    // Send initial state
    this.sendToClient(ws, {
      type: "PLAYER_ASSIGNED",
      playerId: playerId,
      board: this.gameState.board,
      gameOver: this.gameState.gameOver,
      winner: this.gameState.winner,
      connectedPlayers: this.gameState.players.length,
    });

    // Broadcast connection status
    this.broadcastToAll({
      type: "CONNECTION_STATUS",
      connectedPlayers: this.gameState.players.length,
      canStart: this.gameState.players.length === 2,
    });

    ws.on("message", (data) => {
      try {
        const message = JSON.parse(data);
        this.handleMessage(ws, message);
      } catch (error) {
        console.error("Error parsing message:", error);
      }
    });

    ws.on("close", () => {
      this.handleDisconnection(ws);
    });
  }

  handleMessage(ws, message) {
    // Find the player making the move
    const player = this.gameState.players.find((p) => p.ws === ws);
    const playerId = player ? player.playerId : null;

    switch (message.type) {
      case "CLIENT_HELLO":
        this.handleClientHello(ws, message.clientId);
        break;
      case "INCREMENT":
        this.handleIncrement(message.square, playerId);
        break;
      case "RESET_GAME":
        this.resetGame();
        break;
      case "RESET_SERVER":
        console.log("Server reset requested by client");
        this.resetServer();
        break;
      default:
        console.log("Unknown message type:", message.type);
    }
  }

  handleIncrement(square, playerId) {
    if (this.gameState.gameOver) {
      return; // Ignore moves after game over
    }

    const [row, col] = square;

    // Increment the square value
    this.gameState.board[row][col] += 1;

    // Track click counts
    if (playerId && this.gameState.clickCounts[playerId] !== undefined) {
      this.gameState.clickCounts[playerId] += 1;
    }

    // Broadcast update to all clients
    this.broadcastToAll({
      type: "UPDATE",
      square: square,
      value: this.gameState.board[row][col],
      board: this.gameState.board,
      clickCounts: this.gameState.clickCounts,
    });

    // Check for winner
    this.checkForWinner();
  }

  checkForWinner() {
    const board = this.gameState.board;
    const size = 5;

    // Check rows
    for (let row = 0; row < size; row++) {
      if (this.checkLine(board[row])) {
        this.endGame(this.getWinner(board[row]), [row, 0, row, 4]);
        return;
      }
    }

    // Check columns
    for (let col = 0; col < size; col++) {
      const column = [];
      for (let row = 0; row < size; row++) {
        column.push(board[row][col]);
      }
      if (this.checkLine(column)) {
        this.endGame(this.getWinner(column), [0, col, 4, col]);
        return;
      }
    }

    // Check diagonals
    const diagonal1 = [];
    const diagonal2 = [];
    for (let i = 0; i < size; i++) {
      diagonal1.push(board[i][i]);
      diagonal2.push(board[i][size - 1 - i]);
    }

    if (this.checkLine(diagonal1)) {
      this.endGame(this.getWinner(diagonal1), [0, 0, 4, 4]);
      return;
    }

    if (this.checkLine(diagonal2)) {
      this.endGame(this.getWinner(diagonal2), [0, 4, 4, 0]);
      return;
    }
  }

  checkLine(line) {
    const nonZeroValues = line.filter((val) => val !== 0);
    if (nonZeroValues.length !== 5) return false;

    const allOdd = nonZeroValues.every((val) => val % 2 === 1);
    const allEven = nonZeroValues.every((val) => val % 2 === 0);

    return allOdd || allEven;
  }

  getWinner(line) {
    const nonZeroValues = line.filter((val) => val !== 0);
    if (nonZeroValues.length === 0) return null;

    const allOdd = nonZeroValues.every((val) => val % 2 === 1);
    return allOdd ? "ODD" : "EVEN";
  }

  endGame(winner, winningLine) {
    this.gameState.gameOver = true;
    this.gameState.winner = winner;
    this.gameState.winningLine = winningLine;

    this.broadcastToAll({
      type: "GAME_OVER",
      winner: winner,
      winningLine: winningLine,
    });
  }

  resetGame() {
    this.gameState = {
      ...this.gameState,
      board: Array(5)
        .fill()
        .map(() => Array(5).fill(0)),
      gameOver: false,
      winner: null,
      winningLine: null,
      clickCounts: { ODD: 0, EVEN: 0 },
    };

    console.log("Game reset. Current players:", this.gameState.players.length);

    this.broadcastToAll({
      type: "GAME_RESET",
      board: this.gameState.board,
      clickCounts: this.gameState.clickCounts,
    });
  }

  // Add method to completely reset server (for debugging)
  resetServer() {
    console.log("Resetting entire server state...");
    this.gameState = {
      board: Array(5)
        .fill()
        .map(() => Array(5).fill(0)),
      players: [],
      currentGame: null,
      gameOver: false,
      winner: null,
      winningLine: null,
      clickCounts: { ODD: 0, EVEN: 0 },
    };
    console.log("Server state reset complete.");
  }

  handleDisconnection(ws) {
    const playersBefore = this.gameState.players.length;

    // Find and remove the disconnected player
    const disconnectedPlayer = this.gameState.players.find(
      (player) => player.ws === ws
    );
    this.gameState.players = this.gameState.players.filter(
      (player) => player.ws !== ws
    );

    const playersAfter = this.gameState.players.length;
    const timestamp = new Date().toLocaleTimeString();
    console.log(
      `[${timestamp}] Client disconnected. Players before: ${playersBefore}, after: ${playersAfter}`
    );

    if (disconnectedPlayer) {
      console.log(`Disconnected player was: ${disconnectedPlayer.playerId}`);
    }

    // End game immediately if someone disconnects during gameplay
    if (
      this.gameState.players.length < 2 &&
      !this.gameState.gameOver &&
      playersBefore === 2
    ) {
      this.gameState.gameOver = true;
      this.gameState.winner = "DISCONNECTED";

      this.broadcastToAll({
        type: "GAME_OVER",
        winner: "DISCONNECTED",
        reason: "Player disconnected",
      });
    }

    // Broadcast updated connection status
    this.broadcastToAll({
      type: "CONNECTION_STATUS",
      connectedPlayers: this.gameState.players.length,
      canStart: this.gameState.players.length === 2,
    });
  }

  sendToClient(ws, message) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  broadcastToAll(message) {
    this.gameState.players.forEach((player) => {
      this.sendToClient(player.ws, message);
    });
  }

  handleClientHello(ws, clientId) {
    const player = this.gameState.players.find((p) => p.ws === ws);
    if (player) {
      player.clientId = clientId;
      console.log(`Client ${clientId} identified as player ${player.playerId}`);

      // Check for duplicate client IDs (page refresh detection)
      const duplicates = this.gameState.players.filter(
        (p) => p.clientId === clientId && p.ws !== ws
      );
      if (duplicates.length > 0) {
        console.log(
          `Found ${duplicates.length} duplicate connections for client ${clientId}, cleaning up...`
        );
        duplicates.forEach((duplicate) => {
          console.log(
            `Removing dead connection for player: ${duplicate.playerId} (client: ${duplicate.clientId})`
          );
          duplicate.ws.close(1000, "Duplicate connection");
        });
        this.cleanupDeadConnections();
      }
    }
  }

  // Clean up dead WebSocket connections
  cleanupDeadConnections() {
    const beforeCount = this.gameState.players.length;
    const beforePlayers = this.gameState.players.map((p) => ({
      id: p.playerId,
      clientId: p.clientId,
    }));

    this.gameState.players = this.gameState.players.filter((player) => {
      const isAlive =
        player.ws.readyState === WebSocket.OPEN ||
        player.ws.readyState === WebSocket.CONNECTING;

      if (!isAlive) {
        console.log(
          `Removing dead connection for player: ${player.playerId} (client: ${player.clientId})`
        );
      }

      return isAlive;
    });

    const afterCount = this.gameState.players.length;
    const afterPlayers = this.gameState.players.map((p) => ({
      id: p.playerId,
      clientId: p.clientId,
    }));

    if (beforeCount !== afterCount) {
      console.log(`Cleaned up ${beforeCount - afterCount} dead connections`);
      console.log("Before cleanup:", beforePlayers);
      console.log("After cleanup:", afterPlayers);

      // Broadcast updated connection status if anything changed
      this.broadcastToAll({
        type: "CONNECTION_STATUS",
        connectedPlayers: this.gameState.players.length,
        canStart: this.gameState.players.length === 2,
      });
    }
  }
}

new GameServer();
