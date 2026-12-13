export const DESKTOP_WORKSPACES = [
  { id: "create", label: "Create", path: "/create" },
  { id: "shoots", label: "Shoots", path: "/shoots" },
  { id: "projects", label: "Dashboard", path: "/projects" },
  { id: "library", label: "Library", path: "/library" },
];

// Mobile prioritizes the four places used during an active render workflow.
// Dashboard, Tools, and Settings remain available from More.
export const MOBILE_WORKSPACES = ["create", "library", "shoots", "queue"];
export const EDITOR_CATEGORIES = ["Cast", "Appearance", "Wardrobe", "Pose", "Scene", "Camera", "Lighting", "Style"];
export const SECONDARY_DESTINATIONS = [
  { id: "tools", label: "Tools", path: "/tools" },
  { id: "queue", label: "Queue", path: "/queue" },
  { id: "settings", label: "Settings", path: "/settings" },
];
export const getMobileWorkspaces = () => [
  ...DESKTOP_WORKSPACES.filter(item => MOBILE_WORKSPACES.includes(item.id)),
  ...SECONDARY_DESTINATIONS.filter(item => MOBILE_WORKSPACES.includes(item.id)),
];
