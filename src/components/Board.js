import React from "react";
import Square from "./Square";

const Board = ({
  board,
  onSquareClick,
  winningLine,
  pendingMoves,
  flashEffects,
}) => {
  const isWinningSquare = (row, col) => {
    if (!winningLine) return false;

    const [startRow, startCol, endRow, endCol] = winningLine;

    // Check if this square is on the winning line
    if (startRow === endRow) {
      // Horizontal line
      return (
        row === startRow &&
        col >= Math.min(startCol, endCol) &&
        col <= Math.max(startCol, endCol)
      );
    } else if (startCol === endCol) {
      // Vertical line
      return (
        col === startCol &&
        row >= Math.min(startRow, endRow) &&
        row <= Math.max(startRow, endRow)
      );
    } else {
      // Diagonal line
      const rowDiff = endRow - startRow;
      const colDiff = endCol - startCol;
      const steps = Math.abs(rowDiff);

      for (let i = 0; i <= steps; i++) {
        const checkRow = startRow + (rowDiff / steps) * i;
        const checkCol = startCol + (colDiff / steps) * i;
        if (checkRow === row && checkCol === col) {
          return true;
        }
      }
    }

    return false;
  };

  const isPendingSquare = (row, col) => {
    return (
      pendingMoves &&
      pendingMoves.some((move) => move[0] === row && move[1] === col)
    );
  };

  const getFlashEffect = (row, col) => {
    if (!flashEffects) return null;
    const flash = flashEffects.find(
      (effect) => effect.square[0] === row && effect.square[1] === col
    );
    return flash ? flash.type : null;
  };

  return (
    <div className="board">
      {board.map((row, rowIndex) =>
        row.map((cellValue, colIndex) => (
          <Square
            key={`${rowIndex}-${colIndex}`}
            value={cellValue}
            onClick={() => onSquareClick(rowIndex, colIndex)}
            isWinning={isWinningSquare(rowIndex, colIndex)}
            isPending={isPendingSquare(rowIndex, colIndex)}
            hasFlash={getFlashEffect(rowIndex, colIndex)}
          />
        ))
      )}
    </div>
  );
};

export default Board;
