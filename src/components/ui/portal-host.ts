import * as React from "react";

/**
 * Where menus, pop-ups and dialogs are drawn. Empty means the main page; a panel shown in its
 * own window (second monitor) sets its window's body, so its menus open in that window.
 */
const PortalHostContext = React.createContext<HTMLElement | undefined>(undefined);

export const PortalHostProvider = PortalHostContext.Provider;
export const usePortalHost = () => React.useContext(PortalHostContext);
