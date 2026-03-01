// sidebar-loader.js
async function loadSidebar() {
  const mount = document.getElementById("sidebar-mount");
  if (!mount) return;

  // Load the sidebar HTML
  const res = await fetch("sidebar.html", { cache: "no-store" });
  const html = await res.text();
  mount.innerHTML = html;

  // Hook up user tree toggle
  const toggleBtn = document.getElementById("userToggleBtn");
  const tree = document.getElementById("user-tree");

  if (toggleBtn && tree) {
    toggleBtn.addEventListener("click", () => {
      const isOpen = tree.style.display === "block";
      tree.style.display = isOpen ? "none" : "block";
      toggleBtn.setAttribute("aria-expanded", String(!isOpen));

      // Visual rotation uses your existing CSS: .nav-item.active .tree-arrow
      const userTab = document.getElementById("tab-user");
      if (userTab) userTab.classList.toggle("active", !isOpen);
    });
  }

  // Highlight active page
  setActiveNavFromFilename();
}

function setActiveNavFromFilename() {
  const filename = (location.pathname.split("/").pop() || "index.html").toLowerCase();

  const map = {
    "dashboard.html": "dashboard",
    "property.html": "property",
    "reports.html": "reports",
    "users.html": "users",
    "user-log.html": "user-log",
    "scanner.html": "scanner",
  };

  const key = map[filename];
  if (!key) return;

  // Clear old active states
  document.querySelectorAll(".nav-item").forEach((li) => li.classList.remove("active"));
  document.querySelectorAll(".nav-group li").forEach((li) => li.classList.remove("active"));

  // Mark current
  const exact = document.querySelector(`[data-page="${key}"]`);
  if (exact) exact.classList.add("active");

  // If inside user pages, open tree + mark parent
  if (key === "users" || key === "user-log") {
    const tree = document.getElementById("user-tree");
    const parent = document.getElementById("tab-user");
    const toggleBtn = document.getElementById("userToggleBtn");

    if (tree) tree.style.display = "block";
    if (parent) parent.classList.add("active");
    if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "true");
  }
}

// Load sidebar after DOM is ready
document.addEventListener("DOMContentLoaded", loadSidebar);
