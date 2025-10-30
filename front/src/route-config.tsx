import { createBrowserRouter } from "react-router-dom";
import { Classbook } from "./pages/Classbook.tsx";

export const router = createBrowserRouter([
   { path: "/", element: <Classbook />  }
])