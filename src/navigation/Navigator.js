import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

const NavContext = createContext(null);

export const CommonActions = {
  reset: ({ index = 0, routes = [] }) => ({
    type: 'RESET',
    payload: { index, routes },
  }),
};

export function NavigationProvider({ initialRouteName = 'Splash', children }) {
  const [stack, setStack] = useState([{ name: initialRouteName, params: {} }]);
  const [activeTab, setActiveTab] = useState('HomeTab');
  const [focusTick, setFocusTick] = useState(0);

  const current = stack[stack.length - 1];

  const navigate = useCallback((name, params = {}) => {
    if (name === 'MainTabs' && params?.screen) {
      setActiveTab(params.screen);
    }
    setStack((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.name === name && name === 'MainTabs') {
        return prev;
      }
      return [...prev, { name, params }];
    });
    setFocusTick((t) => t + 1);
  }, []);

  const replace = useCallback((name, params = {}) => {
    if (name === 'MainTabs' && params?.screen) {
      setActiveTab(params.screen);
    }
    setStack((prev) => [...prev.slice(0, -1), { name, params }]);
    setFocusTick((t) => t + 1);
  }, []);

  const goBack = useCallback(() => {
    setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
    setFocusTick((t) => t + 1);
  }, []);

  const dispatch = useCallback((action) => {
    if (action?.type === 'RESET') {
      const routes = action.payload?.routes || [];
      if (routes.length > 0) {
        const last = routes[routes.length - 1];
        if (last.name === 'MainTabs' && last.params?.screen) {
          setActiveTab(last.params.screen);
        }
        setStack(routes.map((r) => ({ name: r.name, params: r.params || {} })));
        setFocusTick((t) => t + 1);
      }
    }
  }, []);

  const setOptions = useCallback(() => {}, []);

  return (
    <NavContext.Provider
      value={{
        stack,
        current,
        activeTab,
        setActiveTab,
        focusTick,
        navigate,
        replace,
        goBack,
        dispatch,
        setOptions,
      }}
    >
      {children}
    </NavContext.Provider>
  );
}

export function useNavigation() {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error('useNavigation must be used inside NavigationProvider');
  return {
    navigate: ctx.navigate,
    replace: ctx.replace,
    goBack: ctx.goBack,
    canGoBack: () => ctx.stack.length > 1,
    dispatch: ctx.dispatch,
    setOptions: ctx.setOptions,
  };
}

export function useRoute() {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error('useRoute must be used inside NavigationProvider');
  return ctx.current;
}

export function useNavState() {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error('useNavState must be used inside NavigationProvider');
  return ctx;
}

export function useFocusEffect(effectCallback) {
  const ctx = useContext(NavContext);
  const focusTick = ctx ? ctx.focusTick : 0;
  const activeTab = ctx ? ctx.activeTab : '';
  const callbackRef = useRef(effectCallback);
  callbackRef.current = effectCallback;

  useEffect(() => {
    const cleanup = callbackRef.current();
    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, [focusTick, activeTab]);
}
