// Tells every screen who is signed in: { uid, role, profile }.
import { createContext, useContext } from 'react';

export const SessionContext = createContext(null);
export const useSession = () => useContext(SessionContext);
