// Shared student state: the alert, and "my building" (chosen once, saved on the phone).
import { createContext, useContext } from 'react';

export const StudentContext = createContext(null);
export const useStudent = () => useContext(StudentContext);
