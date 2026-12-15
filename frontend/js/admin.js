const session = requireRole(["Admin","Receptionist"]);
if (!session) throw new Error("Protected admin page");

function adminLayout(pageTitle, activePage) {
    initializeLayout(activePage, "admin");
    const title = document.getElementById("pageTitle");
    if (title) title.textContent = pageTitle;
}

function actionButtons(id, type) {
    const edit = `<button type="button" class="action-btn" onclick="openEdit('${type}','${id}')" title="Edit"><i data-lucide="pencil"></i></button>`;
    return `<button type="button" class="action-btn" onclick="openView('${type}','${id}')" title="View"><i data-lucide="eye"></i></button>${edit}<button type="button" class="action-btn danger" onclick="deleteItem('${type}','${id}')" title="Delete"><i data-lucide="trash-2"></i></button>`;
}

function openModal(title) {
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("dataModal").classList.add("show");
}
function closeModal() { document.getElementById("dataModal").classList.remove("show"); }

function openView(type, id) {
    let item, entries;
    if (type==="patient") { item=getCollection("patients").find(x=>x.id===id); entries={ID:item.id,Name:item.name,Age:item.age,Gender:item.gender,Phone:item.phone,Email:item.email,"Blood group":item.bloodGroup,Address:item.address,"Registered":item.registeredDate}; }
    if (type==="doctor") { item=getCollection("doctors").find(x=>x.id===id); entries={ID:item.id,Name:item.name,Specialization:item.specialization,Phone:item.phone,Email:item.email,"Consultation fee":formatCurrency(item.fee),Availability:item.availability}; }
    if (type==="appointment") { item=getCollection("appointments").find(x=>x.id===id); entries={ID:item.id,Patient:getPatientName(item.patientId),Doctor:getDoctorName(item.doctorId),Date:item.date,Time:item.time,Reason:item.reason,Status:item.status}; }
    if (type==="record") { item=getCollection("records").find(x=>x.id===id); entries={ID:item.id,Patient:getPatientName(item.patientId),Doctor:getDoctorName(item.doctorId),Date:item.date,Diagnosis:item.diagnosis,Symptoms:item.symptoms,"Doctor notes":item.notes,Prescription:item.prescription}; }
    if (type==="invoice") { item=getCollection("invoices").find(x=>x.id===id); entries={ID:item.id,Patient:getPatientName(item.patientId),Date:item.date,"Consultation fee":formatCurrency(item.consultationFee),"Additional charges":formatCurrency(item.additionalCharges),Discount:formatCurrency(item.discount),Total:formatCurrency(item.total),"Payment method":item.paymentMethod,"Payment status":item.paymentStatus}; }
    document.getElementById("viewTitle").textContent=type.charAt(0).toUpperCase()+type.slice(1)+" details";
    document.getElementById("viewContent").innerHTML=Object.entries(entries).map(([k,v])=>`<div class="detail-item"><span>${escapeHTML(k)}</span><strong>${escapeHTML(v)}</strong></div>`).join("");
    document.getElementById("viewModal").classList.add("show");
}

function closeView() { document.getElementById("viewModal").classList.remove("show"); }

function deleteItem(type, id) {
    if (!confirmDelete()) return;
    const map={patient:"patients",doctor:"doctors",appointment:"appointments",record:"records",invoice:"invoices"};
    const key=map[type], items=getCollection(key), item=items.find(x=>x.id===id);
    setCollection(key,items.filter(x=>x.id!==id));
    if (type==="doctor") {
        const linkedUser=getDoctorUser(item);
        setCollection("users",getCollection("users").filter(user=>user.id!==linkedUser?.id));
    }
    showToast(`${type.charAt(0).toUpperCase()+type.slice(1)} deleted`);
    location.reload();
}

function getOptions(collection, label, idField="id", textField="name") {
    return collection.map(x=>`<option value="${x[idField]}">${escapeHTML(x[textField])}</option>`).join("");
}

function renderPatients(search="") {
    const term=search.toLowerCase();
    const items=getCollection("patients").filter(p=>Object.values(p).some(v=>String(v).toLowerCase().includes(term)));
    document.getElementById("tableBody").innerHTML=items.length?items.map(p=>`<tr><td>${p.id}</td><td>${escapeHTML(p.name)}</td><td>${p.age}</td><td>${escapeHTML(p.gender)}</td><td>${escapeHTML(p.phone)}</td><td>${escapeHTML(p.bloodGroup)}</td><td>${actionButtons(p.id,"patient")}</td></tr>`).join(""):`<tr><td colspan="7" class="empty-state">No patients found</td></tr>`;
    refreshIcons();
}
function patientForm(item={}) {
    return `<input type="hidden" id="editId" value="${item.id||""}">
    <div class="form-grid"><div class="form-group"><label>Name *</label><input id="name" value="${escapeHTML(item.name||"")}" required></div><div class="form-group"><label>Age *</label><input id="age" type="number" min="0" value="${item.age||""}" required></div><div class="form-group"><label>Gender *</label><select id="gender"><option>Female</option><option>Male</option><option>Other</option></select></div><div class="form-group"><label>Phone *</label><input id="phone" value="${escapeHTML(item.phone||"")}" required></div><div class="form-group"><label>Email</label><input id="email" type="email" value="${escapeHTML(item.email||"")}" ></div><div class="form-group"><label>Blood group</label><input id="bloodGroup" value="${escapeHTML(item.bloodGroup||"")}"></div><div class="form-group full-width"><label>Address</label><textarea id="address" rows="3">${escapeHTML(item.address||"")}</textarea></div></div>`;
}
function openPatient(item=null) {
    document.getElementById("modalForm").innerHTML=patientForm(item||{});
    if(item) document.getElementById("gender").value=item.gender;
    openModal(item?"Edit patient":"Add patient");
}
function savePatient(e) {
    e.preventDefault(); const id=document.getElementById("editId").value; const items=getCollection("patients");
    const data={id:id||generateId("PAT",items),name:document.getElementById("name").value.trim(),age:Number(document.getElementById("age").value),gender:document.getElementById("gender").value,phone:document.getElementById("phone").value.trim(),email:document.getElementById("email").value.trim(),bloodGroup:document.getElementById("bloodGroup").value.trim(),address:document.getElementById("address").value.trim(),registeredDate:itemDate(id,items)};
    if(id) setCollection("patients",items.map(x=>x.id===id?{...x,...data}:x)); else setCollection("patients",[...items,data]);
    closeModal();showToast(id?"Patient updated":"Patient added");renderPatients(document.getElementById("searchInput")?.value||"");
}
function itemDate(id,items){return id?items.find(x=>x.id===id)?.registeredDate||today():today();}

function renderDoctors(search="") {
    const term=search.toLowerCase(), items=getCollection("doctors").filter(d=>Object.values(d).some(v=>String(v).toLowerCase().includes(term)));
    document.getElementById("tableBody").innerHTML=items.length?items.map(d=>`<tr><td>${d.id}</td><td>${escapeHTML(d.name)}</td><td>${escapeHTML(d.specialization)}</td><td>${escapeHTML(d.phone)}</td><td>${formatCurrency(d.fee)}</td><td><span class="badge ${statusClass(d.availability)}">${escapeHTML(d.availability)}</span></td><td>${actionButtons(d.id,"doctor")}</td></tr>`).join(""):`<tr><td colspan="7" class="empty-state">No doctors found</td></tr>`;
    refreshIcons();
}
function getDoctorUser(doctor) {
    if(!doctor)return null;
    const users=getCollection("users");
    return users.find(user=>user.role==="Doctor"&&user.doctorId===doctor.id)
        || users.find(user=>user.role==="Doctor"&&String(user.email||"").toLowerCase()===String(doctor.email||"").toLowerCase())
        || null;
}
function doctorForm(item={}) {
    const linkedUser=item.id?getDoctorUser(item):null;
    const accountMessage=linkedUser
        ? "Doctor login is connected. Leave password blank to keep the current password."
        : "No login is connected yet. Set an initial password to create doctor portal access.";
    const passwordLabel=linkedUser?"New password (optional)":"Initial password *";
    return `<input type="hidden" id="editId" value="${item.id||""}">
    <div class="form-grid">
      <div class="form-group"><label>Name *</label><input id="name" value="${escapeHTML(item.name||"")}" required></div>
      <div class="form-group"><label>Specialization *</label><input id="specialization" value="${escapeHTML(item.specialization||"")}" required></div>
      <div class="form-group"><label>Phone *</label><input id="phone" value="${escapeHTML(item.phone||"")}" required></div>
      <div class="form-group"><label>Login email *</label><input id="email" type="email" value="${escapeHTML(item.email||"")}" required></div>
      <div class="form-group"><label>${passwordLabel}</label><input id="doctorPassword" type="password" minlength="8" ${linkedUser?"":"required"} autocomplete="new-password" placeholder="${linkedUser?"Leave blank to keep current password":"At least 8 characters"}"><small class="form-help">${escapeHTML(accountMessage)}</small></div>
      <div class="form-group"><label>Consultation fee *</label><input id="fee" type="number" min="0" value="${item.fee||0}" required></div>
      <div class="form-group"><label>Availability</label><select id="availability"><option>Available</option><option>On Leave</option><option>Unavailable</option></select></div>
    </div>`;
}
function openDoctor(item=null){document.getElementById("modalForm").innerHTML=doctorForm(item||{});if(item)document.getElementById("availability").value=item.availability;openModal(item?"Edit doctor":"Add doctor");}
function saveDoctor(e){
    e.preventDefault();
    const id=document.getElementById("editId").value,items=getCollection("doctors");
    const data={id:id||generateId("DOC",items),name:document.getElementById("name").value.trim(),specialization:document.getElementById("specialization").value.trim(),phone:document.getElementById("phone").value.trim(),email:document.getElementById("email").value.trim(),fee:Number(document.getElementById("fee").value),availability:document.getElementById("availability").value};
    const users=getCollection("users"),linkedUser=id?getDoctorUser(items.find(doctor=>doctor.id===id)) : null;
    const duplicate=users.find(user=>String(user.email||"").toLowerCase()===data.email.toLowerCase()&&user.id!==linkedUser?.id);
    if(duplicate){showToast("This email is already used by another login account.","error");return;}
    const password=document.getElementById("doctorPassword").value;
    if(!linkedUser&&!password){showToast("Set an initial password to create the doctor login.","error");return;}
    setCollection("doctors",id?items.map(doctor=>doctor.id===id?data:doctor):[...items,data]);
    if(linkedUser){
        setCollection("users",users.map(user=>user.id===linkedUser.id?{...user,name:data.name,email:data.email,doctorId:data.id,...(password?{password}: {})}:user));
    }else{
        setCollection("users",[...users,{id:generateId("USR",users),role:"Doctor",name:data.name,email:data.email,password,doctorId:data.id}]);
    }
    closeModal();
    showToast(id?"Doctor and login updated":"Doctor and login created. Share the login email and password with the doctor.");
    renderDoctors(document.getElementById("searchInput")?.value||"");
}

function renderAppointments(search="",status="") {
    const term=search.toLowerCase(); let items=getCollection("appointments").filter(a=>Object.values(a).some(v=>String(v).toLowerCase().includes(term))&&(status?String(a.status).toLowerCase()===status.toLowerCase():true));
    document.getElementById("tableBody").innerHTML=items.length?items.map(a=>`<tr><td>${a.id}</td><td>${escapeHTML(getPatientName(a.patientId))}</td><td>${escapeHTML(getDoctorName(a.doctorId))}</td><td>${a.date}</td><td>${a.time}</td><td><span class="badge ${statusClass(a.status)}">${escapeHTML(a.status)}</span></td><td>${actionButtons(a.id,"appointment")}</td></tr>`).join(""):`<tr><td colspan="7" class="empty-state">No appointments found</td></tr>`;
    refreshIcons();
}
function appointmentForm(item={}) {return `<input type="hidden" id="editId" value="${item.id||""}"><div class="form-grid"><div class="form-group"><label>Patient *</label><select id="patientId" required><option value="">Select patient</option>${getOptions(getCollection("patients"),"Patient")}</select></div><div class="form-group"><label>Doctor *</label><select id="doctorId" required><option value="">Select doctor</option>${getOptions(getCollection("doctors"),"Doctor")}</select></div><div class="form-group"><label>Date *</label><input id="date" type="date" value="${item.date||today()}" required></div><div class="form-group"><label>Time *</label><input id="time" type="time" value="${item.time||""}" required></div><div class="form-group full-width"><label>Reason *</label><textarea id="reason" rows="3" required>${escapeHTML(item.reason||"")}</textarea></div><div class="form-group"><label>Status</label><select id="status"><option>Confirmed</option><option>Pending</option><option>Completed</option><option>Cancelled</option></select></div></div>`;}
function openAppointment(item=null){document.getElementById("modalForm").innerHTML=appointmentForm(item||{});if(item){document.getElementById("patientId").value=item.patientId;document.getElementById("doctorId").value=item.doctorId;document.getElementById("status").value=item.status;}openModal(item?"Edit appointment":"Book appointment");}
function saveAppointment(e){e.preventDefault();const id=document.getElementById("editId").value,items=getCollection("appointments"),data={id:id||generateId("APT",items),patientId:document.getElementById("patientId").value,doctorId:document.getElementById("doctorId").value,date:document.getElementById("date").value,time:document.getElementById("time").value,reason:document.getElementById("reason").value.trim(),status:document.getElementById("status").value};setCollection("appointments",id?items.map(x=>x.id===id?data:x):[...items,data]);closeModal();showToast(id?"Appointment updated":"Appointment booked");renderAppointments(document.getElementById("searchInput")?.value||"",document.getElementById("statusFilter")?.value||"");}

function renderRecords(search="") {const term=search.toLowerCase(),items=getCollection("records").filter(r=>Object.values(r).some(v=>String(v).toLowerCase().includes(term)));document.getElementById("tableBody").innerHTML=items.length?items.map(r=>`<tr><td>${r.id}</td><td>${escapeHTML(getPatientName(r.patientId))}</td><td>${escapeHTML(getDoctorName(r.doctorId))}</td><td>${r.date}</td><td>${escapeHTML(r.diagnosis)}</td><td>${actionButtons(r.id,"record")}</td></tr>`).join(""):`<tr><td colspan="6" class="empty-state">No records found</td></tr>`;refreshIcons();}
function recordForm(item={}){return `<input type="hidden" id="editId" value="${item.id||""}"><div class="form-grid"><div class="form-group"><label>Patient *</label><select id="patientId" required>${getOptions(getCollection("patients"),"Patient")}</select></div><div class="form-group"><label>Doctor *</label><select id="doctorId" required>${getOptions(getCollection("doctors"),"Doctor")}</select></div><div class="form-group"><label>Visit date *</label><input id="date" type="date" value="${item.date||today()}" required></div><div class="form-group"><label>Diagnosis *</label><input id="diagnosis" value="${escapeHTML(item.diagnosis||"")}" required></div><div class="form-group full-width"><label>Symptoms</label><textarea id="symptoms" rows="3">${escapeHTML(item.symptoms||"")}</textarea></div><div class="form-group full-width"><label>Doctor notes</label><textarea id="notes" rows="3">${escapeHTML(item.notes||"")}</textarea></div><div class="form-group full-width"><label>Prescription</label><textarea id="prescription" rows="3">${escapeHTML(item.prescription||"")}</textarea></div></div>`;}
function openRecord(item=null){document.getElementById("modalForm").innerHTML=recordForm(item||{});if(item){document.getElementById("patientId").value=item.patientId;document.getElementById("doctorId").value=item.doctorId;}openModal(item?"Edit medical record":"Add medical record");}
function saveRecord(e){e.preventDefault();const id=document.getElementById("editId").value,items=getCollection("records"),data={id:id||generateId("REC",items),patientId:document.getElementById("patientId").value,doctorId:document.getElementById("doctorId").value,date:document.getElementById("date").value,diagnosis:document.getElementById("diagnosis").value.trim(),symptoms:document.getElementById("symptoms").value.trim(),notes:document.getElementById("notes").value.trim(),prescription:document.getElementById("prescription").value.trim()};setCollection("records",id?items.map(x=>x.id===id?data:x):[...items,data]);closeModal();showToast(id?"Record updated":"Record added");renderRecords(document.getElementById("searchInput")?.value||"");}

function calculateInvoice(){const fee=Number(document.getElementById("consultationFee").value||0),extra=Number(document.getElementById("additionalCharges").value||0),discount=Number(document.getElementById("discount").value||0);document.getElementById("total").value=Math.max(0,fee+extra-discount);}
function renderInvoices(search=""){
    const term=search.toLowerCase(),items=getCollection("invoices").filter(i=>Object.values(i).some(v=>String(v).toLowerCase().includes(term)));
    document.getElementById("tableBody").innerHTML=items.length?items.map(i=>`<tr><td>${i.id}</td><td>${escapeHTML(getPatientName(i.patientId))}</td><td>${i.date}</td><td>${formatCurrency(i.total)}</td><td>${escapeHTML(i.paymentMethod)}</td><td><span class="badge ${statusClass(i.paymentStatus)}">${escapeHTML(i.paymentStatus)}</span></td><td>${actionButtons(i.id,"invoice")}</td></tr>`).join(""):`<tr><td colspan="7" class="empty-state">No invoices found</td></tr>`;
    refreshIcons();
    const paidRevenue=document.getElementById("paidRevenue"),pendingRevenue=document.getElementById("pendingRevenue");
    if(paidRevenue)paidRevenue.textContent=formatCurrency(getCollection("invoices").filter(i=>i.paymentStatus==="Paid").reduce((n,i)=>n+Number(i.total||0),0));
    if(pendingRevenue)pendingRevenue.textContent=formatCurrency(getCollection("invoices").filter(i=>i.paymentStatus==="Pending").reduce((n,i)=>n+Number(i.total||0),0));
}
function invoiceForm(item={}){
    return `<input type="hidden" id="editId" value="${item.id||""}"><div class="form-grid"><div class="form-group"><label>Patient *</label><select id="patientId" required>${getOptions(getCollection("patients"),"Patient")}</select></div><div class="form-group"><label>Appointment</label><select id="appointmentId"><option value="">Select appointment</option>${getOptions(getCollection("appointments"),"Appointment","id","id")}</select></div><div class="form-group"><label>Consultation fee</label><input id="consultationFee" type="number" min="0" value="${Number(item.consultationFee||0)}"></div><div class="form-group"><label>Additional charges</label><input id="additionalCharges" type="number" min="0" value="${Number(item.additionalCharges||0)}"></div><div class="form-group"><label>Discount</label><input id="discount" type="number" min="0" value="${Number(item.discount||0)}"></div><div class="form-group"><label>Total</label><input id="total" type="number" value="${Number(item.total||0)}" readonly></div><div class="form-group"><label>Payment method</label><select id="paymentMethod"><option>Cash</option><option>UPI</option><option>Card</option><option>Other</option></select></div><div class="form-group"><label>Payment status</label><select id="paymentStatus"><option>Paid</option><option>Pending</option></select></div></div>`;
}
function openInvoice(item=null){
    document.getElementById("modalForm").innerHTML=invoiceForm(item||{});
    if(item){
        document.getElementById("patientId").value=item.patientId;
        document.getElementById("appointmentId").value=item.appointmentId||"";
        document.getElementById("paymentMethod").value=item.paymentMethod;
        document.getElementById("paymentStatus").value=item.paymentStatus;
    }
    ["consultationFee","additionalCharges","discount"].forEach(id=>document.getElementById(id).addEventListener("input",calculateInvoice));
    openModal(item?"Edit invoice":"Create invoice");
}
function saveInvoice(e){
    e.preventDefault();
    const id=document.getElementById("editId").value,items=getCollection("invoices");
    const existing=items.find(invoice=>invoice.id===id);
    const data={id:id||generateId("INV",items),patientId:document.getElementById("patientId").value,appointmentId:document.getElementById("appointmentId").value,date:existing?.date||today(),consultationFee:Number(document.getElementById("consultationFee").value),additionalCharges:Number(document.getElementById("additionalCharges").value),discount:Number(document.getElementById("discount").value),total:Number(document.getElementById("total").value),paymentMethod:document.getElementById("paymentMethod").value,paymentStatus:document.getElementById("paymentStatus").value};
    setCollection("invoices",id?items.map(invoice=>invoice.id===id?data:invoice):[...items,data]);
    closeModal();
    showToast(id?"Invoice updated":"Invoice created");
    renderInvoices(document.getElementById("searchInput")?.value||"");
}

function openEdit(type,id) {
    if(type==="patient")openPatient(getCollection("patients").find(x=>x.id===id));
    if(type==="doctor")openDoctor(getCollection("doctors").find(x=>x.id===id));
    if(type==="appointment")openAppointment(getCollection("appointments").find(x=>x.id===id));
    if(type==="record")openRecord(getCollection("records").find(x=>x.id===id));
    if(type==="invoice")openInvoice(getCollection("invoices").find(x=>x.id===id));
}
