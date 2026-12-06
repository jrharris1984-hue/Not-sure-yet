let currentContext = {};
const EVENT_NAME = 'ultra-studio:assistant-context';

export function publishStudioAssistantContext(context) {
  currentContext = context && typeof context === 'object' ? context : {};
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: currentContext }));
  }
}

export function readStudioAssistantContext() {
  return currentContext;
}

export function studioAssistantContextEventName() {
  return EVENT_NAME;
}
