const STORAGE_KEYS = {
    patients: "medicare_patients",
    doctors: "medicare_doctors",
    appointments: "medicare_appointments",
    records: "medicare_records",
    invoices: "medicare_invoices",
    settings: "medicare_settings",
    users: "medicare_users",
    session: "medicare_session"
};

function loadData(key, defaultValue) {
    try {
        const saved = localStorage.getItem(key);
        return saved ? JSON.parse(saved) : defaultValue;
    } catch (error) {
        console.error("Storage error:", error);
        return defaultValue;
    }
}

function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function today() {
    const date = new Date();
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().split("T")[0];
}

function migrateStorage() {
    if (!localStorage.getItem(STORAGE_KEYS.patients)) {
        saveData(STORAGE_KEYS.patients, [
            { id:"PAT001", name:"Ananya Sharma", age:25, gender:"Female", phone:"9876543210", email:"ananya@example.com", bloodGroup:"A+", address:"Chennai", registeredDate:"2026-11-18" },
            { id:"PAT002", name:"Rahul Kumar", age:32, gender:"Male", phone:"9876543211", email:"rahul@example.com", bloodGroup:"B+", address:"Salem", registeredDate:"2026-11-17" }
        ]);
    }
    if (!localStorage.getItem(STORAGE_KEYS.doctors)) {
        saveData(STORAGE_KEYS.doctors, [
            { id:"DOC001", name:"Dr. Arun Kumar", specialization:"General Physician", phone:"9876543212", email:"arun@example.com", fee:500, availability:"Available" },
            { id:"DOC002", name:"Dr. Priya", specialization:"Cardiologist", phone:"9876543213", email:"priya@example.com", fee:800, availability:"Available" }
        ]);
    }
    if (!localStorage.getItem(STORAGE_KEYS.appointments)) {
        saveData(STORAGE_KEYS.appointments, [
            { id:"APT001", patientId:"PAT001", doctorId:"DOC001", date:today(), time:"09:30", reason:"General check-up", status:"Confirmed" },
            { id:"APT002", patientId:"PAT002", doctorId:"DOC002", date:today(), time:"11:00", reason:"Follow-up consultation", status:"Pending" }
        ]);
    }
    if (!localStorage.getItem(STORAGE_KEYS.records)) {
        saveData(STORAGE_KEYS.records, [
            { id:"REC001", patientId:"PAT001", doctorId:"DOC001", date:today(), diagnosis:"Seasonal allergy", symptoms:"Sneezing and nasal congestion", notes:"Symptoms are mild.", prescription:"Antihistamine as directed" },
            { id:"REC002", patientId:"PAT002", doctorId:"DOC002", date:today(), diagnosis:"Routine follow-up", symptoms:"No new symptoms reported.", notes:"Patient is stable at follow-up.", prescription:"Continue existing care plan." }
        ]);
    }
    const sampleRecordMigrationKey = "medicare_sample_records_v1";
    if (!localStorage.getItem(sampleRecordMigrationKey)) {
        const patients = getCollection("patients");
        let records = getCollection("records");
        const samples = [
            { patientId:"PAT001", doctorId:"DOC001", diagnosis:"Seasonal allergy", symptoms:"Sneezing and nasal congestion", notes:"Symptoms are mild.", prescription:"Antihistamine as directed" },
            { patientId:"PAT002", doctorId:"DOC002", diagnosis:"Routine follow-up", symptoms:"No new symptoms reported.", notes:"Patient is stable at follow-up.", prescription:"Continue existing care plan." }
        ];
        const additions = [];
        samples.forEach(sample => {
            if (patients.some(patient => patient.id === sample.patientId)
                && !records.some(record => record.patientId === sample.patientId)) {
                additions.push({ ...sample, id:generateId("REC", [...records, ...additions]), date:today() });
            }
        });
        if (additions.length) {
            records = [...records, ...additions];
            setCollection("records", records);
        }
        localStorage.setItem(sampleRecordMigrationKey, "true");
    }
    const additionalSampleRecordMigrationKey = "medicare_sample_records_v2";
    if (!localStorage.getItem(additionalSampleRecordMigrationKey)) {
        const patients = getCollection("patients");
        let records = getCollection("records");
        const samples = [
            { patientId:"PAT001", doctorId:"DOC001", diagnosis:"Allergy follow-up", symptoms:"Occasional sneezing.", notes:"Symptoms are improving at follow-up.", prescription:"Continue existing care plan." },
            { patientId:"PAT002", doctorId:"DOC002", diagnosis:"Routine health review", symptoms:"No new concerns reported.", notes:"General follow-up; vital signs reviewed.", prescription:"Continue routine follow-up as advised." }
        ];
        const additions = [];
        samples.forEach(sample => {
            if (patients.some(patient => patient.id === sample.patientId)) {
                additions.push({ ...sample, id:generateId("REC", [...records, ...additions]), date:today() });
            }
        });
        if (additions.length) {
            records = [...records, ...additions];
            setCollection("records", records);
        }
        localStorage.setItem(additionalSampleRecordMigrationKey, "true");
    }
    if (!localStorage.getItem(STORAGE_KEYS.invoices)) {
        saveData(STORAGE_KEYS.invoices, [
            { id:"INV001", patientId:"PAT001", appointmentId:"APT001", date:today(), consultationFee:500, additionalCharges:0, discount:0, total:500, paymentMethod:"UPI", paymentStatus:"Paid" },
            { id:"INV002", patientId:"PAT002", appointmentId:"APT002", date:today(), consultationFee:800, additionalCharges:0, discount:0, total:800, paymentMethod:"Cash", paymentStatus:"Pending" }
        ]);
    }
    const sampleInvoiceMigrationKey = "medicare_sample_invoices_v1";
    if (!localStorage.getItem(sampleInvoiceMigrationKey)) {
        const patients = getCollection("patients");
        let invoices = getCollection("invoices");
        const samples = [
            { patientId:"PAT001", appointmentId:"APT001", consultationFee:500, additionalCharges:0, discount:0, total:500, paymentMethod:"UPI", paymentStatus:"Paid" },
            { patientId:"PAT002", appointmentId:"APT002", consultationFee:800, additionalCharges:0, discount:0, total:800, paymentMethod:"Cash", paymentStatus:"Pending" }
        ];
        const additions = [];
        samples.forEach(sample => {
            if (patients.some(patient => patient.id === sample.patientId)
                && !invoices.some(invoice => invoice.patientId === sample.patientId)) {
                additions.push({ ...sample, id:generateId("INV", [...invoices, ...additions]), date:today() });
            }
        });
        if (additions.length) {
            invoices = [...invoices, ...additions];
            setCollection("invoices", invoices);
        }
        localStorage.setItem(sampleInvoiceMigrationKey, "true");
    }
    if (!localStorage.getItem(STORAGE_KEYS.settings)) {
        saveData(STORAGE_KEYS.settings, { clinicName:"MediCare Clinic", phone:"044-1234-5678", email:"info@medicare.com", address:"Chennai, India", workingHours:"8:00 AM - 8:00 PM" });
    }
}

function getCollection(name) {
    return loadData(STORAGE_KEYS[name], []);
}

function setCollection(name, value) {
    saveData(STORAGE_KEYS[name], value);
}

function generateId(prefix, collection) {
    const max = collection.reduce((n, item) => Math.max(n, parseInt(String(item.id).replace(prefix, ""), 10) || 0), 0);
    return prefix + String(max + 1).padStart(3, "0");
}

migrateStorage();
