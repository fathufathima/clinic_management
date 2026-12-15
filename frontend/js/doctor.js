const session = requireRole(["Doctor"]);
if (!session) throw new Error("Protected doctor page");
const doctorId = session.doctorId;
if (!doctorId || !getCollection("doctors").some(doctor=>doctor.id===doctorId)) {
    logout();
    throw new Error("Doctor account is not linked to an active doctor profile");
}

function doctorLayout(title, activePage) {
    initializeLayout(title, activePage);
    const pageTitle=document.getElementById("pageTitle");
    if(pageTitle) pageTitle.textContent=title;
}
function doctorAppointments() {
    return getCollection("appointments").filter(a=>a.doctorId===doctorId);
}
function doctorRecords() {
    return getCollection("records").filter(r=>r.doctorId===doctorId);
}
function doctorPatients() {
    const ids=new Set([...doctorAppointments().map(a=>a.patientId),...doctorRecords().map(r=>r.patientId)]);
    return getCollection("patients").filter(p=>ids.has(p.id));
}
function doctorActionButtons(type,id) {
    if(type==="appointment")return `<button class="action-btn" onclick="viewDoctorAppointment('${id}')" title="View"><i data-lucide="eye"></i></button>`;
    return `<button class="action-btn" onclick="viewDoctorRecord('${id}')" title="View"><i data-lucide="eye"></i></button>`;
}
function viewDoctorAppointment(id) {
    const a=getCollection("appointments").find(x=>x.id===id);
    document.getElementById("viewTitle").textContent="Appointment details";
    document.getElementById("viewContent").innerHTML=[["ID",a.id],["Patient",getPatientName(a.patientId)],["Date",a.date],["Time",a.time],["Reason",a.reason],["Status",a.status]].map(([k,v])=>`<div class="detail-item"><span>${escapeHTML(k)}</span><strong>${escapeHTML(v)}</strong></div>`).join("");
    document.getElementById("viewModal").classList.add("show");
}
function viewDoctorRecord(id) {
    const r=getCollection("records").find(x=>x.id===id);
    document.getElementById("viewTitle").textContent="Medical record";
    document.getElementById("viewContent").innerHTML=[["ID",r.id],["Patient",getPatientName(r.patientId)],["Date",r.date],["Diagnosis",r.diagnosis],["Symptoms",r.symptoms],["Notes",r.notes],["Prescription",r.prescription]].map(([k,v])=>`<div class="detail-item"><span>${escapeHTML(k)}</span><strong>${escapeHTML(v||"-")}</strong></div>`).join("");
    document.getElementById("viewModal").classList.add("show");
}
function closeView(){document.getElementById("viewModal").classList.remove("show");}
function renderDoctorAppointments(search="",status="") {
    const term=search.toLowerCase();
    let items=doctorAppointments().filter(a=>Object.values(a).some(v=>String(v).toLowerCase().includes(term)||getPatientName(a.patientId).toLowerCase().includes(term))&&(status?String(a.status).toLowerCase()===status.toLowerCase():true));
    document.getElementById("tableBody").innerHTML=items.length?items.map(a=>`<tr><td>${a.id}</td><td>${escapeHTML(getPatientName(a.patientId))}</td><td>${a.date}</td><td>${a.time}</td><td>${escapeHTML(a.reason)}</td><td><span class="badge ${statusClass(a.status)}">${escapeHTML(a.status)}</span></td><td>${a.status==="Completed"?"":`<button class="action-btn" onclick="completeAppointment('${a.id}') "title="Mark completed"><i data-lucide="check"></i></button>`}${doctorActionButtons("appointment",a.id)}</td></tr>`).join(""):`<tr><td colspan="7" class="empty-state">No appointments found</td></tr>`;
    refreshIcons();
}
function completeAppointment(id){const items=getCollection("appointments");setCollection("appointments",items.map(a=>a.id===id?{...a,status:"Completed"}:a));showToast("Appointment marked completed");renderDoctorAppointments(document.getElementById("searchInput")?.value||"",document.getElementById("statusFilter")?.value||"");}
function renderDoctorPatients(search=""){
    const term=search.toLowerCase(),items=doctorPatients().filter(p=>Object.values(p).some(v=>String(v).toLowerCase().includes(term)));
    document.getElementById("tableBody").innerHTML=items.length?items.map(p=>{const appointments=doctorAppointments().filter(a=>a.patientId===p.id);return `<tr><td>${p.id}</td><td>${escapeHTML(p.name)}</td><td>${p.age}</td><td>${escapeHTML(p.gender)}</td><td>${escapeHTML(p.phone)}</td><td>${escapeHTML(p.email||"-")}</td><td><button class="action-btn" onclick="viewDoctorPatient('${p.id}') "title="View history"><i data-lucide="eye"></i></button></td></tr>`;}).join(""):`<tr><td colspan="7" class="empty-state">No assigned patients found</td></tr>`;
    refreshIcons();
}
function viewDoctorPatient(id){
    const p=getCollection("patients").find(x=>x.id===id), appointments=doctorAppointments().filter(a=>a.patientId===id),records=doctorRecords().filter(r=>r.patientId===id);
    document.getElementById("viewTitle").textContent=p.name;
    document.getElementById("viewContent").innerHTML=`<div class="detail-item"><span>Patient ID</span><strong>${p.id}</strong></div><div class="detail-item"><span>Contact</span><strong>${escapeHTML(p.phone)} / ${escapeHTML(p.email||"-")}</strong></div><div class="detail-item full-width"><span>Appointment history</span><strong>${appointments.map(a=>`${a.date} ${a.time} — ${escapeHTML(a.status)}`).join("<br>")||"No appointments"}</strong></div><div class="detail-item full-width"><span>Medical history</span><strong>${records.map(r=>`${r.date}: ${escapeHTML(r.diagnosis)}`).join("<br>")||"No records"}</strong></div>`;
    document.getElementById("viewModal").classList.add("show");
}
function renderDoctorRecords(search=""){
    const term=search.toLowerCase(),items=doctorRecords().filter(r=>Object.values(r).some(v=>String(v).toLowerCase().includes(term)||getPatientName(r.patientId).toLowerCase().includes(term)));
    document.getElementById("tableBody").innerHTML=items.length?items.map(r=>`<tr><td>${r.id}</td><td>${escapeHTML(getPatientName(r.patientId))}</td><td>${r.date}</td><td>${escapeHTML(r.diagnosis)}</td><td>${doctorActionButtons("record",r.id)}</td></tr>`).join(""):`<tr><td colspan="5" class="empty-state">No records found</td></tr>`;
    refreshIcons();
}
function openDoctorRecord(){
    const patients=doctorPatients();
    document.getElementById("modalForm").innerHTML=`<div class="form-grid"><div class="form-group"><label>Patient *</label><select id="patientId" required><option value="">Select patient</option>${patients.map(p=>`<option value="${p.id}">${escapeHTML(p.name)}</option>`).join("")}</select></div><div class="form-group"><label>Visit date *</label><input id="date" type="date" value="${today()}" required></div><div class="form-group full-width"><label>Diagnosis *</label><input id="diagnosis" required></div><div class="form-group full-width"><label>Symptoms</label><textarea id="symptoms" rows="3"></textarea></div><div class="form-group full-width"><label>Doctor notes</label><textarea id="notes" rows="3"></textarea></div><div class="form-group full-width"><label>Prescription</label><textarea id="prescription" rows="3"></textarea></div></div>`;
    document.getElementById("recordModal").classList.add("show");
}
function saveDoctorRecord(e){
    e.preventDefault();const items=getCollection("records"),data={id:generateId("REC",items),patientId:document.getElementById("patientId").value,doctorId,date:document.getElementById("date").value,diagnosis:document.getElementById("diagnosis").value.trim(),symptoms:document.getElementById("symptoms").value.trim(),notes:document.getElementById("notes").value.trim(),prescription:document.getElementById("prescription").value.trim()};
    setCollection("records",[...items,data]);document.getElementById("recordModal").classList.remove("show");showToast("Medical record saved");renderDoctorRecords(document.getElementById("searchInput")?.value||"");
}
