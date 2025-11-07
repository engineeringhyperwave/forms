// report.js
// Firebase 配置（和 dashboard 一致）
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

let userRole = "employee";
let currentUser = null;
let currentDocId = null;

// 工具函数
function getVal(id) {
  return document.getElementById(id)?.value || "";
}
function setVal(id, value) {
  const el = document.getElementById(id);
  if (el) el.value = value || "";
}

// 登录状态监听
auth.onAuthStateChanged(async (user) => {
  if (!user) {
    alert("Please log in first.");
    window.location.href = "login.html";
    return;
  }

  currentUser = user;

  // 获取 URL 中的 report ID
  const urlParams = new URLSearchParams(window.location.search);
  const urlDocId = urlParams.get("id");
  if (urlDocId) {
    sessionStorage.setItem("currentReportId", urlDocId);
  }
  currentDocId = sessionStorage.getItem("currentReportId");

  // 获取用户角色
  const userDoc = await db.collection("users").doc(user.uid).get();
  userRole = userDoc.exists ? userDoc.data().role : "employee";

  // 控制字段显示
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
    hide(reviewFields);
    const report = currentDocId ? await loadReport() : null;
    if (report && report.status === "Reviewed") {
      show(approveFields);
    } else {
      hide(approveFields);
    }
  }

  // 加载已有报告
  if (currentDocId) {
    await loadReport();
  }

  // 提交表单
  document.getElementById("reportForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    const now = firebase.firestore.FieldValue.serverTimestamp();
    let data = {};

    if (userRole === "employee") {
      data = {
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
          parts: parseFloat(getVal("costParts")) || 0,
          labour: parseFloat(getVal("costLabour")) || 0,
          loss: parseFloat(getVal("costLoss")) || 0,
          total: parseFloat(getVal("costTotal")) || 0,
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
        createdAt: now,
        updatedAt: now
      };

      if (currentDocId) {
        await db.collection("forms").doc(currentDocId).update(data);
      } else {
        const docRef = await db.collection("forms").add(data);
        currentDocId = docRef.id;
        sessionStorage.setItem("currentReportId", currentDocId);
      }
    } else if (userRole === "reviewer") {
      data = {
        reviewedBy: {
          name: getVal("reviewedName"),
          position: getVal("reviewedPosition"),
          comment: getVal("reviewedComment"),
          date: getVal("reviewedDate"),
        },
        status: "Reviewed",
        reviewedAt: now,
        updatedAt: now
      };
      await db.collection("forms").doc(currentDocId).update(data);
    } else if (userRole === "approver") {
      data = {
        approvedBy: {
          name: getVal("approvedName"),
          position: getVal("approvedPosition"),
          comment: getVal("approvedComment"),
          date: getVal("approvedDate"),
        },
        status: "Approved",
        approvedAt: now,
        updatedAt: now
      };
      await db.collection("forms").doc(currentDocId).update(data);
    }

    alert("Report saved successfully!");
    window.location.href = "dashboard.html";
  });

  // Reject 按钮
  document.getElementById("rejectBtn").addEventListener("click", async () => {
    if (!currentDocId) {
      alert("No report to reject.");
      return;
    }

    let status = "";
    if (userRole === "reviewer") status = "ReviewRejected";
    else if (userRole === "approver") status = "ApprovalRejected";
    else {
      alert("Cancelled.");
      document.getElementById("reportForm").reset();
      return;
    }

    await db.collection("forms").doc(currentDocId).update({
      status,
      rejectedBy: user.uid,
      rejectedAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    alert("Report rejected.");
    window.location.href = "dashboard.html";
  });
});

// 加载报告数据
async function loadReport() {
  if (!currentDocId) return null;
  const doc = await db.collection("forms").doc(currentDocId).get();
  if (!doc.exists) return null;

  const d = doc.data();

  // 填充表单
  setVal("reportNo", d.reportNo);
  setVal("reportDate", d.reportDate);
  setVal("reportedBy", d.reportedBy);
  setVal("department", d.department);
  setVal("machineName", d.machineName);
  setVal("machineID", d.machineID);
  setVal("location", d.location);
  setVal("breakdownTime", d.breakdownTime);
  setVal("restoredTime", d.restoredTime);
  setVal("downtime", d.downtime);
  setVal("summary", d.summary);
  setVal("actionsTaken", d.actionsTaken);

  if (d.findings) {
    setVal("obsMechanical", d.findings.mechanical?.observation);
    setVal("remMechanical", d.findings.mechanical?.remarks);
    setVal("obsElectrical", d.findings.electrical?.observation);
    setVal("remElectrical", d.findings.electrical?.remarks);
    setVal("obsHydraulic", d.findings.hydraulic?.observation);
    setVal("remHydraulic", d.findings.hydraulic?.remarks);
    setVal("obsControl", d.findings.control?.observation);
    setVal("remControl", d.findings.control?.remarks);
    setVal("obsOperator", d.findings.operator?.observation);
    setVal("remOperator", d.findings.operator?.remarks);
    setVal("obsEnv", d.findings.environment?.observation);
    setVal("remEnv", d.findings.environment?.remarks);
  }

  setVal("rootCause", d.rootCause);
  setVal("correctiveActions", d.correctiveActions);
  setVal("preventiveActions", d.preventiveActions);
  setVal("costParts", d.costImpact?.parts);
  setVal("costLabour", d.costImpact?.labour);
  setVal("costLoss", d.costImpact?.loss);
  setVal("costTotal", d.costImpact?.total);
  setVal("attachments", d.attachments);
  setVal("preparedName", d.preparedBy?.name);
  setVal("preparedPosition", d.preparedBy?.position);
  setVal("preparedComment", d.preparedBy?.comment);
  setVal("preparedDate", d.preparedBy?.date);

  if (d.reviewedBy) {
    setVal("reviewedName", d.reviewedBy.name);
    setVal("reviewedPosition", d.reviewedBy.position);
    setVal("reviewedComment", d.reviewedBy.comment);
    setVal("reviewedDate", d.reviewedBy.date);
  }

  if (d.approvedBy) {
    setVal("approvedName", d.approvedBy.name);
    setVal("approvedPosition", d.approvedBy.position);
    setVal("approvedComment", d.approvedBy.comment);
    setVal("approvedDate", d.approvedBy.date);
  }

  // 如果已审批，禁用表单
  if (["Approved", "ReviewRejected", "ApprovalRejected"].includes(d.status)) {
    document.querySelectorAll("input, textarea, select, button").forEach(el => el.disabled = true);
    document.getElementById("rejectBtn").style.display = "none";
  }

  return d;
}