// Firebase 配置
const firebaseConfig = {
  apiKey: "AIzaSyB-YuTbkMy_RIVFkBP2ZvtdlotolBwmg-k",
  authDomain: "approval-system-aaca0.firebaseapp.com",
  projectId: "approval-system-aaca0",
  storageBucket: "approval-system-aaca0.appspot.com",
  messagingSenderId: "671631263917",
  appId: "1:671631263917:web:39951b360243e77efa5e24"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

let userRole = null;
let currentUser = null;
let currentDocId = null; // 假设你从 URL 或 sessionStorage 获取当前报告 ID

// 登录状态监听
auth.onAuthStateChanged(async (user) => {
  if (!user) {
    alert("Please log in first.");
    window.location.href = "login.html";
    return;
  }

  currentUser = user;

  // 获取用户角色（从 users 集合）
  const userDoc = await db.collection("users").doc(user.uid).get();
  userRole = userDoc.exists ? userDoc.data().role : "employee";

  // 控制区域显示
  const reviewFields = ["reviewedSection", "reviewedName", "reviewedPosition", "reviewedComment", "reviewedDate"];
  const approveFields = ["approvedSection", "approvedName", "approvedPosition", "approvedComment", "approvedDate"];

  const hide = (ids) => ids.forEach(id => document.getElementById(id).style.display = "none");
  const show = (ids) => ids.forEach(id => document.getElementById(id).style.display = "block");

  if (userRole === "employee") {
    hide(reviewFields);
    hide(approveFields);
  } else if (userRole === "reviewer") {
    show(reviewFields);
    hide(approveFields);
  } else if (userRole === "approver") {
    // 只有在报告状态为 "Reviewed" 时才显示批准区域
    const report = await loadReport(); // 加载报告数据
    if (report && report.status === "Reviewed") {
      show(approveFields);
    } else {
      hide(approveFields);
    }
    hide(reviewFields);
  }

  // 提交按钮逻辑
  document.getElementById("reportForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    let formData = {};
    const now = new Date();

    if (userRole === "employee") {
      formData = {
        reportNo: getVal("reportNo"),
        reportDate: getVal("reportDate"),
        reportedBy: getVal("reportedBy"),
        department: getVal("department"),
        machineName: getVal("machineName"),
        machineID: getVal("machineID"),
        location: getVal("location"),
        breakdownTime: getVal("breakdownTime"),
        restoredTime: getVal("restoredTime"),
        downtime: getVal("downtime"),
        summary: getVal("summary"),
        actionsTaken: getVal("actionsTaken"),
        findings: {
          mechanical: { observation: getVal("obsMechanical"), remarks: getVal("remMechanical") },
          electrical: { observation: getVal("obsElectrical"), remarks: getVal("remElectrical") },
          hydraulic: { observation: getVal("obsHydraulic"), remarks: getVal("remHydraulic") },
          control: { observation: getVal("obsControl"), remarks: getVal("remControl") },
          operator: { observation: getVal("obsOperator"), remarks: getVal("remOperator") },
          environment: { observation: getVal("obsEnv"), remarks: getVal("remEnv") },
        },
        rootCause: getVal("rootCause"),
        correctiveActions: getVal("correctiveActions"),
        preventiveActions: getVal("preventiveActions"),
        costImpact: {
          parts: parseFloat(getVal("costParts") || 0),
          labour: parseFloat(getVal("costLabour") || 0),
          loss: parseFloat(getVal("costLoss") || 0),
          total: parseFloat(getVal("costTotal") || 0),
        },
        attachments: getVal("attachments"),
        preparedBy: {
          name: getVal("preparedName"),
          position: getVal("preparedPosition"),
          comment: getVal("preparedComment"),
          date: getVal("preparedDate"),
        },
        submittedBy: user.uid,
        status: "Submitted",
        createdAt: now
      };

      const docRef = await db.collection("forms").add(formData);
      currentDocId = docRef.id;
    } else if (userRole === "reviewer") {
      formData = {
        reviewedBy: {
          name: getVal("reviewedName"),
          position: getVal("reviewedPosition"),
          comment: getVal("reviewedComment"),
          date: getVal("reviewedDate"),
        },
        status: "Reviewed",
        reviewedAt: now
      };
      await db.collection("forms").doc(currentDocId).update(formData);
    } else if (userRole === "approver") {
      formData = {
        approvedBy: {
          name: getVal("approvedName"),
          position: getVal("approvedPosition"),
          comment: getVal("approvedComment"),
          date: getVal("approvedDate"),
        },
        status: "Approved",
        approvedAt: now
      };
      await db.collection("forms").doc(currentDocId).update(formData);
    }

    alert("Report submitted successfully!");
    window.location.href = "dashboard.html";
  });

  // Reject 按钮逻辑
  document.getElementById("rejectBtn").addEventListener("click", async () => {
    let status = "";
    if (userRole === "employee") {
      alert("Report cancelled.");
      document.getElementById("reportForm").reset();
      return;
    } else if (userRole === "reviewer") {
      status = "Review Rejected";
    } else if (userRole === "approver") {
      status = "Approval Rejected";
    }

    if (currentDocId) {
      await db.collection("forms").doc(currentDocId).update({
        status,
        rejectedBy: user.uid,
        rejectedAt: new Date()
      });
      alert("Report rejected.");
      window.location.href = "dashboard.html";
    } else {
      alert("No report selected.");
    }
  });
});

// 工具函数
function getVal(id) {
  return document.getElementById(id)?.value || "";
}

async function loadReport() {
  // 示例：从 sessionStorage 或 URL 获取报告 ID
  currentDocId = sessionStorage.getItem("currentReportId");
  if (!currentDocId) return null;

  const doc = await db.collection("forms").doc(currentDocId).get();
  return doc.exists ? doc.data() : null;
}
