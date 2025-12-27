import React from "react";
import MusicGenerator from "./MusicGenerator";
import { ThemeProvider } from "./ThemeContext";
import "./index.css";

function App() {
  return (
    <ThemeProvider>
      <div className="app-container">
        <MusicGenerator />
      </div>
    </ThemeProvider>
  );
}

export default App;
