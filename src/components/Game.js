import React, { useState, useEffect, useRef } from "react";
import Board from "./Board";

const Game = () => {
  const [board, setBoard] = useState(
    Array(5)
      .fill()
      .map(() => Array(5).fill(0))
  );
  const [playerId, setPlayerId] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState("Disconnected");
  const [connectedPlayers, setConnectedPlayers] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);
  const [winningLine, setWinningLine] = useState(null);
  const [pendingMoves, setPendingMoves] = useState([]);
  const [flashEffects, setFlashEffects] = useState([]);
  const [clickCounts, setClickCounts] = useState({ ODD: 0, EVEN: 0 });
  const [lastServerBoard, setLastServerBoard] = useState(null);

  // New Game Approval System
  const [newGameRequest, setNewGameRequest] = useState({
    pending: false,
    requestedBy: null,
    approvedBy: [],
    message: "",
  });

  const wsRef = useRef(null);
  const isUnmountedRef = useRef(false);
  const clientIdRef = useRef(null);

  // Generate unique client ID on mount
  useEffect(() => {
    clientIdRef.current = `client_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;
    // console.log("Generated client ID:", clientIdRef.current);
  }, []);

  useEffect(() => {
    // Prevent multiple connections
    if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) {
      // console.log("WebSocket already exists, skipping connection");
      return;
    }

    connectToServer();

    return () => {
      // console.log("Component unmounting, cleaning up WebSocket");
      isUnmountedRef.current = true;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  const connectToServer = () => {
    try {
      // Prevent duplicate connections
      if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) {
        // console.log("Connection already exists, aborting new connection");
        return;
      }

      // Reset states when attempting to connect
      setConnectionStatus("Connecting...");
      setConnectedPlayers(0);
      setPlayerId(null);

      // console.log("Creating new WebSocket connection...");
      wsRef.current = new WebSocket("ws://localhost:8080");
      wsRef.current.onopen = () => {
        console.log("Connected to server");
        setConnectionStatus("Connected");

        // Send client identification
        if (clientIdRef.current) {
          wsRef.current.send(
            JSON.stringify({
              type: "CLIENT_HELLO",
              clientId: clientIdRef.current,
            })
          );
        }
      };

      wsRef.current.onmessage = (event) => {
        const message = JSON.parse(event.data);
        handleServerMessage(message);
      };

      wsRef.current.onclose = () => {
        // console.log("Disconnected from server");
        setConnectionStatus("Disconnected");
        setConnectedPlayers(0);
        setPlayerId(null);

        // Only reconnect if component is still mounted
        if (!isUnmountedRef.current) {
          setTimeout(connectToServer, 3000);
        }
      };

      wsRef.current.onerror = (error) => {
        // console.error("WebSocket error:", error);
        setConnectionStatus("Connection Error");
        setConnectedPlayers(0);
        setPlayerId(null);
      };
    } catch (error) {
      console.error("Failed to connect to server:", error);
      setConnectionStatus("Connection Failed");
      setConnectedPlayers(0);
      setPlayerId(null);
      setTimeout(connectToServer, 3000);
    }
  };

  const handleServerMessage = (message) => {
    // console.log("Received message:", message.type, message);

    switch (message.type) {
      case "PLAYER_ASSIGNED":
        setPlayerId(message.playerId);
        setBoard(message.board);
        setConnectedPlayers(message.connectedPlayers);
        setGameOver(message.gameOver);
        setWinner(message.winner);
        break;

      case "UPDATE":
        // Check for conflicts and flash effects
        if (lastServerBoard) {
          const flashEffectsArray = [];
          const [row, col] = message.square;
          const expectedValue = lastServerBoard[row][col] + 1;

          if (message.value === expectedValue) {
            // Server confirmed our move - green flash
            flashEffectsArray.push({ square: message.square, type: "green" });
          } else if (message.value !== expectedValue) {
            // Server value differs (rare case) - red flash
            flashEffectsArray.push({ square: message.square, type: "red" });
          }

          setFlashEffects(flashEffectsArray);

          // Clear flash effects after animation
          setTimeout(() => {
            setFlashEffects([]);
          }, 300);
        }

        setLastServerBoard([...message.board]);
        setBoard(message.board);

        // Update click counts from server
        if (message.clickCounts) {
          setClickCounts(message.clickCounts);
        }

        // Remove this move from pending moves
        setPendingMoves((prev) =>
          prev.filter(
            (move) =>
              !(move[0] === message.square[0] && move[1] === message.square[1])
          )
        );
        break;

      case "CONNECTION_STATUS":
        setConnectedPlayers(message.connectedPlayers);
        if (message.connectedPlayers < 2) {
          setConnectionStatus("Waiting for opponent...");
        } else {
          setConnectionStatus("Ready to Play");
        }
        break;

      case "GAME_OVER":
        setGameOver(true);
        setWinner(message.winner);
        setWinningLine(message.winningLine);
        break;

      case "GAME_RESET":
        setBoard(message.board);
        setGameOver(false);
        setWinner(null);
        setWinningLine(null);
        setPendingMoves([]);
        setFlashEffects([]);
        setLastServerBoard(null);

        // Reset click counts from server or to default
        if (message.clickCounts) {
          setClickCounts(message.clickCounts);
        } else {
          setClickCounts({ ODD: 0, EVEN: 0 });
        }
        break;

      case "GAME_FULL":
        setConnectionStatus("Game Full");
        alert(
          "Game is already full with 2 players. Please wait or refresh to try again."
        );
        break;

      default:
        console.log("Unknown message type:", message.type);
    }
  };

  const handleSquareClick = (row, col) => {
    if (
      gameOver ||
      connectionStatus !== "Ready to Play" ||
      connectedPlayers < 2
    ) {
      return;
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      // Add to pending moves (yellow border effect)
      setPendingMoves((prev) => {
        const exists = prev.some((move) => move[0] === row && move[1] === col);
        if (!exists) {
          return [...prev, [row, col]];
        }
        return prev;
      });

      wsRef.current.send(
        JSON.stringify({
          type: "INCREMENT",
          square: [row, col],
        })
      );
    }
  };

  const resetGame = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "RESET_GAME",
        })
      );
    }
  };

  const getConnectionStatusClass = () => {
    if (connectionStatus === "Ready to Play" && connectedPlayers === 2) {
      return "status-connected";
    } else if (
      connectionStatus === "Waiting for opponent..." &&
      connectedPlayers === 1
    ) {
      return "status-waiting";
    } else if (connectionStatus === "Connecting...") {
      return "status-connecting";
    } else if (connectionStatus === "Game Full") {
      return "status-full";
    } else {
      return "status-disconnected";
    }
  };

  const renderGameOverScreen = () => {
    if (!gameOver) return null;

    let message = "";
    if (winner === "DISCONNECTED") {
      message = "Game ended - Player disconnected";
    } else if (winner === "ODD") {
      message = "Odd Player Wins!";
    } else if (winner === "EVEN") {
      message = "Even Player Wins!";
    }

    return (
      <div className="game-over-overlay">
        <div className="game-over-message">
          <h2>Game Over</h2>
          <p>{message}</p>
          <button onClick={resetGame} className="reset-button">
            Play Again
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="game-container">
      <div className="game-header">
        <h1>Distributed Tic-Tac-Toe</h1>
        <div className="game-info">
          <div className="player-info">
            <span className={`player-badge ${playerId?.toLowerCase()}`}>
              You are: {playerId || "Waiting..."}
            </span>
          </div>
          <div className={`connection-status ${getConnectionStatusClass()}`}>
            Status: {connectionStatus}
          </div>
          <div className="players-count">Players: {connectedPlayers}/2</div>
        </div>
      </div>

      {connectionStatus === "Disconnected" ||
      connectionStatus === "Connection Error" ||
      connectionStatus === "Connection Failed" ? (
        <div className="connection-warning">
          <h3>Server Connection Required</h3>
          <p>Please make sure the game server is running:</p>
          <ol>
            <li>Open a terminal</li>
            <li>
              Run: <code>npm run server</code>
            </li>
            <li>Server should start on port 8080</li>
          </ol>
          <p>
            The client will automatically reconnect when the server is
            available.
          </p>
        </div>
      ) : (
        <div className="game-info-section">
          <div className="game-rules">
            <h3>Game Rules:</h3>
            <ul>
              <li>5x5 board with numbers starting at 0</li>
              <li>Click any square to increment by 1</li>
              <li>Both players can click any square anytime</li>
              <li>Odd Player wins with 5 odd numbers in a row</li>
              <li>Even Player wins with 5 even numbers in a row</li>
            </ul>
          </div>

          <div className="click-stats">
            <h3>Click Statistics:</h3>
            <div className="stats-row">
              <div className="stat-item odd-stat">
                <span className="stat-label">Odd Player:</span>
                <span className="stat-value">{clickCounts.ODD} clicks</span>
              </div>
              <div className="stat-item even-stat">
                <span className="stat-label">Even Player:</span>
                <span className="stat-value">{clickCounts.EVEN} clicks</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="game-board-container">
        <Board
          board={board}
          onSquareClick={handleSquareClick}
          winningLine={winningLine}
          pendingMoves={pendingMoves}
          flashEffects={flashEffects}
        />
      </div>

      <div className="game-controls">
        <button
          onClick={resetGame}
          className="new-game-button"
          disabled={
            connectionStatus !== "Ready to Play" || connectedPlayers < 2
          }
        >
          New Game
        </button>
      </div>

      {renderGameOverScreen()}
    </div>
  );
};

export default Game;
