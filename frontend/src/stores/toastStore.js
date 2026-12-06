import { create } from 'zustand';
let nextId = 1;
/** Keep in sync with --dur-exit in global.css. */
const EXIT_MS = 200;
export const useToastStore = create()((set, get) => ({
    toasts: [],
    push: (toast) => {
        const id = nextId++;
        set((state) => ({ toasts: [...state.toasts.slice(-3), { ...toast, id }] }));
        setTimeout(() => get().dismiss(id), toast.tone === 'error' ? 8000 : 4500);
    },
    dismiss: (id) => {
        const current = get().toasts.find((toast) => toast.id === id);
        if (!current || current.leaving)
            return;
        set((state) => ({ toasts: state.toasts.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)) }));
        setTimeout(() => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })), EXIT_MS);
    },
}));
/** Imperative helpers usable from mutation callbacks. */
export const toast = {
    success: (title, description) => useToastStore.getState().push({ tone: 'success', title, description }),
    error: (title, description) => useToastStore.getState().push({ tone: 'error', title, description }),
    info: (title, description) => useToastStore.getState().push({ tone: 'info', title, description }),
};
