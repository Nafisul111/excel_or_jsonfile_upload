
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./components/Home";
import Navbar from "./components/Navbar";
import { NotesProvider } from "./context/NotesContext";
import TableData from "./components/TableData";
function App() {
  return (
    <BrowserRouter>
      <NotesProvider>
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />}></Route>
          <Route path="/Table" element={<TableData />}></Route>

        </Routes>

      </NotesProvider>

    </BrowserRouter>

  );
}

export default App;
