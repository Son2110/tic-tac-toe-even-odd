import React, { useState, useEffect } from "react";

const Square = ({ value, onClick, isWinning, isPending, hasFlash }) => {
  const [flashType, setFlashType] = useState(null);

  useEffect(() => {
    if (hasFlash) {
      setFlashType(hasFlash);
      const timer = setTimeout(() => {
        setFlashType(null);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [hasFlash]);

  const getCellClass = (val) => {
    let baseClass = "cell";

    if (val === 0) {
      baseClass += " zero";
    } else {
      baseClass += val % 2 === 0 ? " even" : " odd";
    }

    if (isWinning) {
      baseClass += " winning";
    }

    if (isPending) {
      baseClass += " pending";
    }

    if (flashType) {
      baseClass += ` flash-${flashType}`;
    }

    return baseClass;
  };

  return (
    <div className={getCellClass(value)} onClick={onClick}>
      {value}
    </div>
  );
};

export default Square;
