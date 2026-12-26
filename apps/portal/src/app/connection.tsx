import { createContext, useContext } from 'react';

/** La conexión elegida vale para toda la sesión del portal. */
export const ConnectionContext = createContext<string | undefined>(undefined);
export const useConnectionId = () => useContext(ConnectionContext);
