import { useState } from "react";
import { createContext } from "react";

const NotesContext = createContext(null);
export const NotesProvider = ({ children }) => {
  const [data, setData] = useState([]);

  return (
    <NotesContext.Provider value={{ data, setData }}>
      {children}
    </NotesContext.Provider>
  );
};
export default NotesContext;
