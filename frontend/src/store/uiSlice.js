import { createSlice } from '@reduxjs/toolkit';

const savedTheme = typeof window !== 'undefined' ? localStorage.getItem('intellistock-theme') || 'light' : 'light';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    theme: savedTheme,
    sidebarCollapsed: false,
    commandPaletteOpen: false,
    reducedMotion: false,
  },
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      if (typeof window !== 'undefined') {
        localStorage.setItem('intellistock-theme', state.theme);
      }
    },
    setTheme(state, action) {
      state.theme = action.payload;
      if (typeof window !== 'undefined') {
        localStorage.setItem('intellistock-theme', state.theme);
      }
    },
    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setCommandPaletteOpen(state, action) {
      state.commandPaletteOpen = action.payload;
    },
    setReducedMotion(state, action) {
      state.reducedMotion = action.payload;
    },
  },
});

export const { toggleTheme, setTheme, toggleSidebar, setCommandPaletteOpen, setReducedMotion } = uiSlice.actions;
export default uiSlice.reducer;
