pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

// ✅ FIXED API BASE
const API_BASE = "/api";

// ---------------- AUTH ----------------
const Auth = {
  currentUser: null,

  showLanding() {
    document.getElementById("authSection").style.display = "flex";
    document.getElementById("dashboardApp").style.display = "none";
    document.getElementById("loginError").classList.add("hidden");
  },

  async handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    if (!res.ok) {
      document.getElementById("loginError").classList.remove("hidden");
      return;
    }

    const user = await res.json();

    this.currentUser = {
      id: user.id,
      username: user.username,
      role: user.role,
      name: user.username.charAt(0).toUpperCase() + user.username.slice(1),
    };

    document.getElementById("authSection").style.display = "none";
    document.getElementById("dashboardApp").style.display = "flex";

    Dashboard.init();
  },

  logout() {
    this.currentUser = null;
    this.showLanding();
  },
};

// ---------------- DASHBOARD ----------------
const Dashboard = {
  docs: [],
  pdfDoc: null,
  pageNum: 1,
  currentDocId: null,

  async init() {
    document.getElementById("navUserName").textContent =
      Auth.currentUser.name;
    document.getElementById("navUserRole").textContent =
      Auth.currentUser.role.toUpperCase();

    if (Auth.currentUser.role === "submitter") {
      document.getElementById("submitterActions").classList.remove("hidden");
      document.getElementById("pageTitle").textContent = "My Workspace";
    } else {
      document.getElementById("submitterActions").classList.add("hidden");
      document.getElementById("pageTitle").textContent =
        "Reviewer Dashboard";
    }

    await this.fetchDocuments();
    this.render();
  },

  async fetchDocuments() {
    const res = await fetch(`${API_BASE}/documents`);
    this.docs = await res.json();
  },

  render() {
    const list = document.getElementById("documentList");
    list.innerHTML = "";

    const sP = document.getElementById("filterPending").checked;
    const sR = document.getElementById("filterRejected").checked;
    const sA = document.getElementById("filterApproved").checked;

    let visibleCount = 0;

    this.docs.forEach((doc) => {
      const isOwner =
        Auth.currentUser.role === "submitter" &&
        doc.username === Auth.currentUser.username;

      const isReviewer = Auth.currentUser.role === "reviewer";

      if (!isOwner && !isReviewer) return;

      if (
        (doc.status === "pending" && sP) ||
        (doc.status === "approved" && sA) ||
        (doc.status === "rejected" && sR)
      ) {
        visibleCount++;

        let rejectionMarkup = "";
        if (doc.status === "rejected" && doc.rejection_reason) {
          rejectionMarkup = `
            <div class="rejection-info">
              <p class="mb-0 text-danger small">
                <strong>Reason:</strong> ${doc.rejection_reason}
              </p>
            </div>`;
        }

        list.innerHTML += `
          <div class="doc-card shadow-sm">
            <div class="d-flex justify-content-between">
              <h5 class="fw-bold mb-1">${doc.title}</h5>
              <span class="badge status-${doc.status}">
                ${doc.status}
              </span>
            </div>
            <p class="small text-muted mb-2">
              Owner: <strong>${doc.username.toUpperCase()}</strong> 
              | File: ${doc.filename} 
              | Version: ${doc.version}
            </p>
            ${rejectionMarkup}
            <div class="mt-3">
              <button class="btn btn-sm btn-primary px-4"
                onclick="Dashboard.viewDocument(${doc.id})">
                ${
                  Auth.currentUser.role === "reviewer" &&
                  doc.status === "pending"
                    ? "Review Now"
                    : "Open Document"
                }
              </button>
            </div>
          </div>`;
      }
    });

    document.getElementById("docCount").textContent =
      visibleCount + " Items";
  },

  openNewUploadModal() {
    const modalElement = document.getElementById("newUploadModal");
    const modal = new bootstrap.Modal(modalElement);
    modal.show();
  },

  async submitNewUpload() {
    const title = document.getElementById("newDocTitle").value;
    const file = document.getElementById("newDocFile").files[0];

    if (!title || !file) return alert("Required fields missing");

    const formData = new FormData();
    formData.append("title", title);
    formData.append("owner_id", Auth.currentUser.id);
    formData.append("file", file);

    await fetch(`${API_BASE}/documents/upload`, {
      method: "POST",
      body: formData,
    });

    bootstrap.Modal.getInstance(
      document.getElementById("newUploadModal")
    ).hide();

    await this.init();
  },

  viewDocument(id) {
    const doc = this.docs.find((d) => d.id === id);
    this.currentDocId = id;

    document.getElementById("viewDocTitle").textContent = doc.title;

    const url = `/uploads/${doc.filename}`;

    // Hide reviewer buttons initially
    const actions = document.getElementById("reviewerModalActions");
    actions.classList.add("hidden");

    pdfjsLib.getDocument(url).promise.then((pdf) => {
      this.pdfDoc = pdf;
      this.pageNum = 1;
      document.getElementById("page_count").textContent = pdf.numPages;
      this.renderPage(1);

      // ✅ Show buttons ONLY after PDF loads
      if (
        Auth.currentUser.role === "reviewer" &&
        doc.status === "pending"
      ) {
        actions.classList.remove("hidden");
      }
    });

    new bootstrap.Modal(
      document.getElementById("viewDocModal")
    ).show();
  },

  renderPage(num) {
    this.pdfDoc.getPage(num).then((page) => {
      const canvas = document.getElementById("pdf-render");
      const viewport = page.getViewport({ scale: 1.5 });
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      page.render({
        canvasContext: canvas.getContext("2d"),
        viewport: viewport,
      });
      document.getElementById("page_num").textContent = num;
    });
  },

  nextPage() {
    if (this.pageNum >= this.pdfDoc.numPages) return;
    this.pageNum++;
    this.renderPage(this.pageNum);
  },

  prevPage() {
    if (this.pageNum <= 1) return;
    this.pageNum--;
    this.renderPage(this.pageNum);
  },

  // ✅ Unified status update (Approve / Reject)
  async updateStatus(status) {
    let reason = null;

    if (status === "rejected") {
      reason = prompt("Enter rejection reason:");
      if (!reason) return;
    }

    await fetch(`${API_BASE}/documents/status/${this.currentDocId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        reason,
        actor: Auth.currentUser.username,
      }),
    });

    bootstrap.Modal.getInstance(
      document.getElementById("viewDocModal")
    ).hide();

    await this.init();
  },
};

document.addEventListener("DOMContentLoaded", () =>
  Auth.showLanding()
);
