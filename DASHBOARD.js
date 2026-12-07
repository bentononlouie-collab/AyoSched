document.getElementById("scheduleForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const studentId = localStorage.getItem("studentId");
    const subjectName = document.getElementById("subjectName").value.trim();
    const instructor = document.getElementById("instructor").value.trim();
    const location = document.getElementById("location").value.trim();
    const scheduleDate = document.getElementById("scheduleDate").value;
    const scheduleType = document.getElementById("scheduleType").value;
    const startTime = document.getElementById("startTime").value;
    const endTime = document.getElementById("endTime").value;
    const description = document.getElementById("description").value.trim();
    const category = document.getElementById("scheduleCategory").value;

    // Convert selected date to day name
    const day = scheduleDate ? new Date(scheduleDate).toLocaleDateString("en-US", { weekday: "long" }) : "";

        if(!studentId){
            alert("Please log in first.");
            return;
        }

    if(!scheduleDate){
        alert("Please select a date.");
        return;
    }

        if(timeToMinutes(startTime) >= timeToMinutes(endTime)){
            alert("End time must be later than start time.");
            return;
        }

        try{
            const response = await fetch("https://ayosched.onrender.com/api/student/schedules", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                }, credentials: 'include', body: JSON.stringify({
                    studentId: studentId,
                    subjectName: subjectName,
                    instructor: instructor,
                    location: location,
                    day: day,
                    scheduleDate: scheduleDate,
                    scheduleType: scheduleType,
                    startTime: startTime,
                    endTime: endTime,
                    description: description,
                    category: category
                })
            });

            const result = await response.json();
            console.log("Schedule response: ", response.status, result);
                if(response.ok){
                    alert(result.message);
                    document.getElementById("scheduleForm").reset();

await loadStudentSchedules();
await loadNotifications();
checkScheduleConflicts();
                }else{
                    alert(result.message);
                }
        }catch(error){
            console.error("Schedule Error: ", error);
            alert("Cannot connect to the server.");
        }
});

const categorySelect = document.getElementById("scheduleCategory");
const subjectTitle = document.getElementById("subjectTitle");
const subjectInput = document.getElementById("subjectName");
const eduFields = document.querySelectorAll(".edu-only");

function toggleCategoryFields(){
    const isPersonal = categorySelect.value === "personal";
    eduFields.forEach(el => {
        if(isPersonal){
            el.classList.add("hide");
        } else {
            el.classList.remove("hide");
        }
    });
    if(isPersonal){
        subjectTitle.textContent = "Task / Activity Name";
        subjectInput.placeholder = "Enter task or activity...";
        document.getElementById("instructor").value = "";
        document.getElementById("location").value = "";
        document.getElementById("scheduleType").value = "";
    } else {
        subjectTitle.textContent = "Subject Name";
        subjectInput.placeholder = "Enter Subject";
    }
}

categorySelect.addEventListener("change", toggleCategoryFields);
toggleCategoryFields();

async function checkScheduleConflicts(){
    const studentId = localStorage.getItem("studentId");

        try{
            const response = await fetch(`https://ayosched.onrender.com/api/student/schedules/conflicts?studentId=${studentId}`, {
                credentials: 'include'
            });
                if(!response.ok){
                    alert("Unable to check schedule conflicts");
                    return;
                }
            const data = await response.json();
            console.log("FULL CONFLICT DATA:", data);
            const conflicts = data.conflicts || [];
            const recommendedScheduleIds = data.recommendedScheduleIds || [];
            console.log("Conflict response:", conflicts);
            console.log("First conflict: ", conflicts[0]);

                if(conflicts.length === 0){
                    alert("No schedule conflicts found!");
                    return;
                }

                if(!studentId){
                    alert("Student ID not found. Please log in again.");
                    return;
                }
                await loadStudentSchedules();

const selectedConflict = conflicts[0];

const pairIds = [
    Number(selectedConflict.firstScheduleId),
    Number(selectedConflict.secondScheduleId)
];

const recommendedId =
    selectedConflict.recommendedScheduleId ??
    pairIds.find(id =>
        recommendedScheduleIds.some(
            recommendedId => Number(recommendedId) === id
        )
    );

if (!recommendedId) {
    console.error("Recommended schedule ID not found:", data);
    alert("Unable to identify the recommended schedule.");
    return;
}

showConflictCard(selectedConflict, recommendedId);
        }catch(error){
            console.error("Conflict Check Error: ", error);
            alert("Unable to connect to the conflict checker.");
        }
}

let allSchedules = [];

async function loadStudentSchedules() {
    const studentId = localStorage.getItem("studentId");

        if(!studentId){
            console.error("Student ID not found. ");
            return;
        }

        try{
            const response = await fetch("https://ayosched.onrender.com/api/student/schedules?studentId=" + studentId, {
                credentials: 'include'
            });

                if(!response.ok){
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.message || "Failed to retrieve schedules: " + response.status);
                }

            allSchedules = await response.json();

console.log("SCHEDULE PRIORITY DEBUG:");

allSchedules.forEach(schedule => {
    console.log({
        id: schedule.id,
        subject: schedule.subjectName,
        priority: schedule.priority,
        priorityRank: schedule.priorityRank,
        fullSchedule: schedule
    });
});
            updateStats();
            displaySchedules();
        }catch(error){
            console.error("Schedule Loading Error.", error);
        }
}

function formatTime(t){
    
    if(!t) return "";
    let [h, m] = t.split(":");
    h = parseInt(h);

    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${m} ${ampm}`;
}

function priorityInfo(p){
    if (p >= 5) return {label: "High", cls: "p-high"};
    if (p === 4) return {label : "Medium", cls:"p-medium"};
    if (p === 3) return {label : "Low", cls:"p-low"};
    return {label: "Minimal", cls: "p-min"};
}


function displaySchedules(selectedDay = "all", selectedDate = null){
    const scheduleDisplay = document.getElementById("scheduleDisplay");

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let filteredSchedules;

// Convert dates into a consistent YYYY-MM-DD format
function getDateKey(date){
    if(!date) return "";

    return String(date).slice(0, 10);
}

const todayKey =
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

if(selectedDate){

    // Show only schedules on the selected calendar date
    filteredSchedules = allSchedules.filter(schedule =>
        getDateKey(schedule.scheduleDate) === selectedDate
    );

} else {

    // Normal dashboard: show all upcoming schedules
    filteredSchedules = allSchedules.filter(schedule => {
        const scheduleDate = getDateKey(schedule.scheduleDate);

        return scheduleDate && scheduleDate >= todayKey;
    });

}

    if(selectedDay !== "all"){
        filteredSchedules = filteredSchedules.filter(schedule =>
            schedule.day?.toLowerCase() === selectedDay.toLowerCase()
        );
    }

    // Sort by actual date, then start time
    filteredSchedules.sort((a, b) => {
        const dateCompare = a.scheduleDate.localeCompare(b.scheduleDate);

        if(dateCompare !== 0) return dateCompare;

        return a.startTime.localeCompare(b.startTime);
    });

    if(filteredSchedules.length === 0){
        scheduleDisplay.innerHTML = `
            <div class="EMPTY">
                <i class="fa-regular fa-calendar-check"></i>
                <h2 class="NOTES">
    ${selectedDate ? "No Schedules on This Date" : "No Upcoming Schedules"}
</h2>
                <p class="NOTES1">Add a schedule to see it here.</p>
            </div>
        `;
        return;
    }

    scheduleDisplay.innerHTML = filteredSchedules.map(schedule => {
        const [year, month, day] = schedule.scheduleDate.split("-").map(Number);

        const formattedDate = new Date(schedule.scheduleDate)
    .toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
    });

        return `
            <div class="schedule-day-row">

                <div class="schedule-day-label">
                    <strong>${formattedDate}</strong>
                    <span>${schedule.day}</span>
                </div>

                <div class="schedule-day-indicator"></div>

                <div class="schedule-day-classes">

                    <div class="schedule-class ${schedule.mutedToday ? 'muted' : ''}">

                        ${schedule.mutedToday ? `
                            <p class="muted-label">Muted Today</p>
                        ` : ''}

                        <h3>${schedule.scheduleType ?? schedule.subjectName ?? ""}</h3>

                        <span class="cat-badge">
                            ${schedule.category === "educational" ? "ACADEMIC" : "PERSONAL"}
                        </span>

                        ${schedule.priorityRank ? `
                            <span class="priority-rank-badge priority-rank-${schedule.priorityRank}">
                                #${schedule.priorityRank}
                            </span>
                        ` : ''}

                        <p>
                            ${formatTime(schedule.startTime)}
                            - ${formatTime(schedule.endTime)},
                            ${schedule.location ?? ""}
                        </p>

                        ${schedule.description ? `
                            <p style="font-size:12px;color:#94a3b8;margin:4px 0 0 0;">
                                ${schedule.description}
                            </p>
                        ` : ''}

                        <p>${schedule.instructor ?? ""}</p>

                        <div class="schedule-class-actions">

                            <span class="priority-badge ${priorityInfo(schedule.priority).cls}">
                                Priority Level = ${schedule.priority ?? 1}
                            </span>

                            ${schedule.scheduleDate ===
                                `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
                                && !schedule.mutedToday ? `
                                <button class="mute-btn" type="button"
                                    onclick="muteSchedule(${schedule.id})">
                                    <i class="fa-solid fa-bell-slash"></i>
                                </button>
                            ` : ''}

                            <button class="delete-btn" type="button"
                                onclick="deleteSchedule(${schedule.id})">
                                <i class="fa-solid fa-trash"></i>
                                Delete
                            </button>

                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join("");
}


const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

days.forEach(day => {
    const button = document.getElementById(day.toLowerCase() + "btn");

    if(button){
        button.addEventListener("click", () => {
            displaySchedules("all");
        });
    }
});

loadStudentSchedules();
setInterval(updateStats, 60000);

// --- Notification System ---
const notificationBtn = document.getElementById("notificationBtn");
const notificationDropdown = document.getElementById("notificationDropdown");
const notificationCount = document.getElementById("notificationCount");
const notificationList = document.getElementById("notificationList");
const closeNotifications = document.getElementById("closeNotifications");

let notificationInterval;


// --- Notification Sound ---
let notificationAudio = null;
let previousNotificationKeys = null;

function unlockNotificationAudio(){
    if(!notificationAudio){
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if(AudioContext){
            notificationAudio = new AudioContext();
        }
    }

    if(notificationAudio?.state === "suspended"){
        notificationAudio.resume();
    }
}

// Unlock audio after the user's first interaction
document.addEventListener("click", unlockNotificationAudio, { once: true });

function playNotificationSound(){
    if(!notificationAudio || notificationAudio.state !== "running") return;

    for(let i = 0; i < 3; i++){
        const startTime = notificationAudio.currentTime + (i * 0.6);

        const oscillator = notificationAudio.createOscillator();
        const gain = notificationAudio.createGain();

        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(880, startTime);

        gain.gain.setValueAtTime(0.25, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);

        oscillator.connect(gain);
        gain.connect(notificationAudio.destination);

        oscillator.start(startTime);
        oscillator.stop(startTime + 0.4);
    }
}

function testNotificationSound(){
    unlockNotificationAudio();

    setTimeout(() => {
        playNotificationSound();
    }, 300);
}

let pendingNotificationSound = false;

async function loadNotifications(){
    const studentId = localStorage.getItem("studentId");
    if(!studentId) return;

    try{
        const response = await fetch(
            `https://ayosched.onrender.com/api/student/schedules/upcoming?studentId=${studentId}&minutesAhead=30`,
            { credentials: 'include' }
        );

        if(!response.ok) return;

        const notifications = await response.json();

        // Detect newly appearing schedules
        const currentNotificationKeys = new Set(
            notifications.map(n => n.id ?? JSON.stringify(n))
        );

        if(previousNotificationKeys !== null){
            const hasNewNotification = [...currentNotificationKeys]
                .some(key => !previousNotificationKeys.has(key));

            if(hasNewNotification){
                if(notificationAudio?.state === "running"){
                    playNotificationSound();
                } else {
                    pendingNotificationSound = true;
                }
            }
        }

        previousNotificationKeys = currentNotificationKeys;

        notificationCount.textContent = notifications.length;
        notificationCount.style.display =
            notifications.length > 0 ? "flex" : "none";

        renderNotifications(notifications);

    }catch(error){
        console.error("Notification loading error:", error);
    }
}

function renderNotifications(notifications){
    if(notifications.length === 0){
        notificationList.innerHTML = '<p class="notification-empty">No upcoming notifications.</p>';
        return;
    }

    notificationList.innerHTML = notifications.map(n => {
        const p = n.priority || 1;
        const priorityClass = p >= 4 ? "high-priority" : p === 3 ? "medium-priority" : "";
        const icon = p >= 4 ? "fa-exclamation-triangle" : p === 3 ? "fa-clock" : "fa-check-circle";
        return `
            <div class="notification-item ${priorityClass}">
                <div class="notification-item-icon">
                    <i class="fa-solid ${icon}"></i>
                </div>
                <div class="notification-item-content">
                    <h4>${n.subjectName || "Task"}</h4>
                    <p>${n.description || "No description"}</p>
                    <p>${n.location ? "📍 " + n.location : ""}</p>
                    <p class="notification-item-time">⏰ ${formatTime(n.startTime)} - ${formatTime(n.endTime)} • ${n.day}</p>
                </div>
            </div>
        `;
    }).join("");
}

notificationBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    notificationDropdown.style.display = notificationDropdown.style.display === "block" ? "none" : "block";
    if(notificationDropdown.style.display === "block"){
        loadNotifications();
    }
});

closeNotifications?.addEventListener("click", (e) => {
    e.stopPropagation();
    notificationDropdown.style.display = "none";
});

document.addEventListener("click", (e) => {
    if(!notificationBtn.contains(e.target) && !notificationDropdown.contains(e.target)){
        notificationDropdown.style.display = "none";
    }
});

// Poll notifications every 60 seconds
notificationInterval = setInterval(loadNotifications, 10000);
loadNotifications();



function updateDeadlineCard() {
    const deadlineEl = document.getElementById("nextDeadline");
    const projectEl = document.getElementById("nextProj");

    if (!deadlineEl || !projectEl) return;

    const now = new Date();

    console.log("All schedules:", allSchedules);
    console.log(
        "Schedule types:",
        allSchedules.map(s => s.scheduleType)
    );

    const upcomingDeadlines = allSchedules
        .filter(schedule => {
            const type = String(schedule.scheduleType || "")
                .trim()
                .toLowerCase();

            // Only Assignment and Project
            if (!["assignment", "project"].includes(type)) {
                return false;
            }

            if (!schedule.scheduleDate || !schedule.startTime) {
                return false;
            }

            const date = String(schedule.scheduleDate).slice(0, 10);
            const time = String(schedule.startTime);

            const [year, month, day] = date.split("-").map(Number);
            const [hour, minute] = time.split(":").map(Number);

            const deadline = new Date(
                year,
                month - 1,
                day,
                hour,
                minute
            );

            return !isNaN(deadline.getTime()) && deadline > now;
        })
        .sort((a, b) => {
            const getDateTime = schedule => {
                const [year, month, day] =
                    String(schedule.scheduleDate).slice(0, 10)
                    .split("-").map(Number);

                const [hour, minute] =
                    String(schedule.startTime).split(":").map(Number);

                return new Date(year, month - 1, day, hour, minute);
            };

            return getDateTime(a) - getDateTime(b);
        });

    console.log("Upcoming deadlines:", upcomingDeadlines);

    if (upcomingDeadlines.length === 0) {
        deadlineEl.textContent = "--";
        projectEl.textContent = "--";
        return;
    }

    const next = upcomingDeadlines[0];

    deadlineEl.textContent = formatTime(next.startTime);
    projectEl.textContent = next.subjectName || "--";
}


function updateStats() {
    const total = new Set(allSchedules.map(s => (s.subjectName || "").trim().toLowerCase()).filter(Boolean)).size;
    const el = document.getElementById("totalSubjects");

        if(el){
            el.textContent = total;
        }

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const todayName = dayNames[new Date().getDay()];
    const todayCount = allSchedules.filter(s => (s.day || "").toLowerCase() === todayName.toLowerCase()).length;
    const todayEl = document.getElementById("classesToday");

        if(todayEl){
            todayEl.textContent = todayCount;
        }

    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const upcoming = allSchedules
        .filter(s => (s.day || "").toLowerCase() === todayName.toLowerCase())
        .filter(s => toMinutes(s.startTime) > nowMinutes)
        .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
    const nextEl = document.getElementById("nextClass");
        if(nextEl){
            nextEl.textContent = upcoming.length ? formatTime(upcoming[0].startTime) : "None";
        }
    const roomEl = document.getElementById("nextRoom");
        if(roomEl){
            roomEl.textContent = upcoming.length ? (upcoming[0].location || "--") : "--";
        }
        const activityEl = document.getElementById("nextActivity");

if(activityEl){
    activityEl.textContent = upcoming.length
        ? (upcoming[0].subjectName || "--")
        : "--";
}
updateDeadlineCard();
}

function toMinutes(t){
    const [h, m] = t.split(":");
    return parseInt(h) * 60 + parseInt(m);
}

function closeConflictCard(){
    document.getElementById("conflictOverlay")?.remove();
}

async function moveSchedule(id, slot){
    const res = await fetch(`https://ayosched.onrender.com/api/student/schedules/${id}/time`, {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        credentials: 'include',
        body: JSON.stringify({startTime: slot.start, endTime: slot.end})
    });

    closeConflictCard();
    if(res.ok) loadStudentSchedules();
    else alert ("Unable to move the schedule.");
}

async function showConflictCard(pair, recommendedId){

    const studentId = localStorage.getItem("studentId");

    const firstId = Number(pair.firstScheduleId);
    const secondId = Number(pair.secondScheduleId);

    // Find the actual schedules from the loaded schedule list
    const first = allSchedules.find(s => Number(s.id) === firstId);
    const second = allSchedules.find(s => Number(s.id) === secondId);

    if(!first || !second){
        console.error("Unable to find conflicting schedules:", pair);
        return;
    }

    // Select the schedule recommended for reconsideration
    const s = Number(recommendedId) === firstId ? first : second;
    const other = Number(recommendedId) === firstId ? second : first;

    const minutes = toMinutes(s.endTime) - toMinutes(s.startTime);

    // Use only the two schedules involved in this conflict
const scheduleA = first;
const scheduleB = second;

// Convert their times into minutes
const startA = toMinutes(scheduleA.startTime);
const endA = toMinutes(scheduleA.endTime);
const startB = toMinutes(scheduleB.startTime);
const endB = toMinutes(scheduleB.endTime);

// Check whether both schedules have the same date
const dateA = String(scheduleA.scheduleDate || "").slice(0, 10);
const dateB = String(scheduleB.scheduleDate || "").slice(0, 10);
const sameDate = dateA !== "" && dateA === dateB;

// Calculate the overlapping period
const overlapStart = Math.max(startA, startB);
const overlapEnd = Math.min(endA, endB);
const overlapDuration = Math.max(0, overlapEnd - overlapStart);

// Check the actual conflict formula
const timeOverlap = startA < endB && startB < endA;
const isConflict = sameDate && timeOverlap;

// Get the priorities calculated by the backend
const priorityA = Number(pair.firstPriority ?? scheduleA.priority ?? 1);
const priorityB = Number(pair.secondPriority ?? scheduleB.priority ?? 1);

// Format calculated minutes as a readable time
function formatAlgorithmTime(value) {
    const hours = Math.floor(value / 60);
    const mins = value % 60;

    return formatTime(
        `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`
    );
}

// Explain why the recommended schedule was selected
let recommendationExplanation = pair.recommendationReason || "";

if (!recommendationExplanation) {
    if (priorityA !== priorityB) {
        recommendationExplanation =
            priorityA < priorityB
                ? `${scheduleA.subjectName} has the lower priority (${priorityA}) compared with ${scheduleB.subjectName} (${priorityB}).`
                : `${scheduleB.subjectName} has the lower priority (${priorityB}) compared with ${scheduleA.subjectName} (${priorityA}).`;
    } else {
    const recommendedStart = toMinutes(s.startTime);
    const otherStart = toMinutes(other.startTime);

    if (recommendedStart > otherStart) {
        recommendationExplanation =
            `Both schedules have equal priority (${priorityA}). The system selects ${s.subjectName} because it starts later (${formatTime(s.startTime)}) than ${other.subjectName} (${formatTime(other.startTime)}).`;
    } else {
        recommendationExplanation =
            `Both schedules have equal priority (${priorityA}). The system selected ${s.subjectName} using its equal-priority tie-breaking rule.`;
    }
}
}

    try {

        const res = await fetch(
            `https://ayosched.onrender.com/api/student/schedules/free-slots?studentId=${studentId}&day=${encodeURIComponent(s.day)}&minutes=${minutes}&excludeId=${s.id}`,
            { credentials: 'include' }
        );

        if(!res.ok){
            throw new Error("Unable to retrieve available time slots.");
        }

        const slots = await res.json();

        closeConflictCard();

        const overlay = document.createElement("div");
        overlay.id = "conflictOverlay";

       
overlay.innerHTML = `
    <div class="conflict-card">

        <!-- HEADER -->
        <div class="conflict-header">
            <div class="conflict-header-icon">
                <i class="fa-solid fa-calendar-xmark"></i>
            </div>

            <div class="conflict-header-text">
                <h3>Schedule Conflict</h3>
                <p>Two activities are scheduled at overlapping times.</p>
            </div>

            <span class="conflict-status">Conflict Detected</span>
        </div>

        <div class="conflict-divider"></div>

        <!-- RECOMMENDATION -->
        <div class="conflict-section">
            <div class="conflict-section-title">
                <i class="fa-solid fa-lightbulb"></i>
                Recommended to Reconsider
            </div>

            <div class="conflict-recommended">
                <div class="conflict-recommended-info">
                    <span class="conflict-small-label">SUGGESTED SCHEDULE</span>
                    <h4>${s.subjectName}</h4>
                    <p>
                        <i class="fa-regular fa-clock"></i>
                        ${formatTime(s.startTime)} - ${formatTime(s.endTime)}
                    </p>
                    <p>
                        <i class="fa-regular fa-calendar"></i>
                        ${s.day}
                    </p>
                </div>

                <div class="conflict-recommended-icon">
                    <i class="fa-solid fa-arrow-right-arrow-left"></i>
                </div>
            </div>
        </div>

        <!-- CONFLICT DETAILS -->
        <div class="conflict-section">
            <div class="conflict-section-title">
                <i class="fa-solid fa-triangle-exclamation"></i>
                Conflicting Schedule
            </div>

            <div class="conflict-details">
                <div class="conflict-subject">
                    <span class="conflict-dot"></span>
                    <div>
                        <strong>${s.subjectName}</strong>
                        <small>${formatTime(s.startTime)} - ${formatTime(s.endTime)}</small>
                    </div>
                </div>

                <div class="conflict-overlap-line">
                    <span>OVERLAPS WITH</span>
                </div>

                <div class="conflict-subject">
                    <span class="conflict-dot second"></span>
                    <div>
                        <strong>${other.subjectName}</strong>
                        <small>${formatTime(other.startTime)} - ${formatTime(other.endTime)}</small>
                    </div>
                </div>
            </div>
        </div>

        <!-- ALGORITHM EXPLANATION -->
<div class="conflict-section">
    <details class="conflict-algorithm">
        <summary>
            <strong>
                <i class="fa-solid fa-calculator"></i>
                How the Algorithm Works
            </strong>
            <span class="algorithm-toggle">View Formula</span>
        </summary>

        <div class="algorithm-content">

            <h4>Step 1: Conflict Detection</h4>

            <p>
                The system checks whether both schedules occur on the
                same date and overlap in time.
            </p>

            <div class="algorithm-formula">
                Same Date AND (SA &lt; EB AND SB &lt; EA)
            </div>

            <p>
                ${scheduleA.subjectName}: 
                ${formatTime(scheduleA.startTime)} &lt;
                ${formatTime(scheduleB.endTime)}
                = ${startA < endB ? "TRUE" : "FALSE"}
            </p>

            <p>
                ${scheduleB.subjectName}:
                ${formatTime(scheduleB.startTime)} &lt;
                ${formatTime(scheduleA.endTime)}
                = ${startB < endA ? "TRUE" : "FALSE"}
            </p>

            <p>
                Same date: ${sameDate ? "TRUE" : "FALSE"}
            </p>

            <div class="algorithm-result">
                Conflict detected: <strong>${isConflict ? "YES" : "NO"}</strong>
            </div>

            <h4>Step 2: Calculate Overlapping Time</h4>

            <p>
                The overlap begins at the later starting time and ends
                at the earlier ending time.
            </p>

            <div class="algorithm-formula">
                Overlap Start: ${formatAlgorithmTime(overlapStart)}<br>
                Overlap End: ${formatAlgorithmTime(overlapEnd)}<br>
                Overlapping Duration: ${overlapDuration} minutes
            </div>

            <h4>Step 3: Compare Priority Levels</h4>

            <p>
                ${scheduleA.subjectName}: Priority ${priorityA}
            </p>

            <p>
                ${scheduleB.subjectName}: Priority ${priorityB}
            </p>

            <p>
                A higher priority number means a higher priority.
                Priority 5 is the highest.
            </p>

            <h4>Step 4: Recommendation</h4>

            <p>${recommendationExplanation}</p>

            <div class="algorithm-result">
                Recommended schedule for adjustment:
                <strong>${s.subjectName}</strong>
            </div>

        </div>
    </details>
</div>

        <!-- AVAILABLE TIME SLOTS -->
        <div class="conflict-section">
            <div class="conflict-section-title">
                <i class="fa-regular fa-clock"></i>
                Available Time Slots
            </div>

            <p class="conflict-description">
                Choose an available time to reschedule
                <strong>${s.subjectName}</strong>.
            </p>

            <div id="slotList" class="conflict-slot-list"></div>
        </div>

        <!-- MANUAL TIME -->
        <div class="conflict-manual">
            <div class="conflict-section-title">
                <i class="fa-solid fa-sliders"></i>
                Custom Schedule
            </div>

            <p class="conflict-description">
                Prefer another time? Enter your preferred schedule below.
            </p>

            <div class="conflict-time-inputs">
                <div>
                    <label for="manualStartTime">Start Time</label>
                    <input type="time" id="manualStartTime">
                </div>

                <div>
                    <label for="manualEndTime">End Time</label>
                    <input type="time" id="manualEndTime">
                </div>
            </div>

            <button id="manualTimeSave" class="conflict-save-btn" type="button">
                <i class="fa-solid fa-check"></i>
                Save Custom Time
            </button>
        </div>

        <!-- FOOTER -->
        <div class="conflict-footer">
            <button id="conflictKeep" class="conflict-keep-btn" type="button">
                Keep Current Schedule
            </button>
        </div>

    </div>
`;


        document.body.appendChild(overlay);

        const list = overlay.querySelector("#slotList");

        if(!slots.length){
            list.textContent = "No free slot of that length on this day.";
        }

        slots.forEach(slot => {

            const btn = document.createElement("button");

            btn.className = "slot-btn";
            btn.textContent =
                `${formatTime(slot.start)} - ${formatTime(slot.end)}`;

            btn.addEventListener("click", () => {
                moveSchedule(s.id, slot);
            });

            list.appendChild(btn);

        });

        overlay.querySelector("#conflictKeep")
            .addEventListener("click", closeConflictCard);
        overlay.querySelector("#manualTimeSave").addEventListener("click", () => {
            const start = overlay.querySelector("#manualStartTime").value;
            const end = overlay.querySelector("#manualEndTime").value;
                if(!start || !end){
                    alert("Please enter both start and end times.");
                    return;
                }
                if(toMinutes(end) <= toMinutes(start)){
                    alert("End time must be later than start time.");
                    return;
                }
                moveSchedule(s.id, {start, end});
        });

    } catch(error) {
        console.error("Conflict Card Error:", error);
        alert("Unable to load available time slots.");
    }
}

function timeToMinutes(t){
    if(!t) return 0;
    // Handle HTML5 time input format "HH:MM"
    const m = t.trim().match(/^(\d{1,2}):(\d{2})$/);
    if(m){
        return parseInt(m[1]) * 60 + parseInt(m[2]);
    }
    // Handle "HH:MM AM/PM" format
    const m2 = t.trim().toUpperCase().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/);
    if(m2){
        let h = parseInt(m2[1]);
        if(m2[3] === "PM" && h !== 12) h += 12;
        if(m2[3] === "AM" && h === 12) h = 0;
        return h * 60 + parseInt(m2[2]);
    }
    return 0;
}

const calendarPopup = document.getElementById("calendarPopup");
    console.log("calendar popup");
const calendarMonth = document.getElementById("calendarMonth");
const calendarDates = document.getElementById("calendarDates");

let currentDate = new Date();

function displayCalendar(){
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const today = new Date();
        calendarMonth.textContent = currentDate.toLocaleString("en-US", {month: "long", year: "numeric"});
    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
        calendarDates.innerHTML =  "";

        for(let i = 0; i < firstDay; i++){
            calendarDates.innerHTML += "<span></span>";
        }

        for(let day = 1; day <= lastDate; day++){

    const dateElement = document.createElement("span");
    dateElement.textContent = day;

    const selectedDate =
        `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    if(
        day === today.getDate() &&
        month === today.getMonth() &&
        year === today.getFullYear()
    ){
        dateElement.classList.add("today");
    }

    // Select a date
    dateElement.addEventListener("click", () => {

        displaySchedules("all", selectedDate);

        calendarPopup.style.display = "none";

    });

    calendarDates.appendChild(dateElement);
}
}

document.getElementById("viewCalendarBtn").addEventListener("click", () => {
    console.log("VIEW CALENDAR BUTTON CLICKED");
    if (calendarPopup.style.display === "none"){
        calendarPopup.style.display = "block";
        displayCalendar();
        console.log("Popup display:", calendarPopup.style.display);
        console.log("Calendar content: ", calendarDates.innerHTML);
    }else{
        calendarPopup.style.display = "none";
    }
});

// Return to normal schedule view when clicking outside MAIN
document.addEventListener("click", (e) => {

    const mainCard = document.querySelector(".MAIN");

    if(!mainCard.contains(e.target)){

        displaySchedules();

        calendarPopup.style.display = "none";

    }

});

document.getElementById("prevMonth").addEventListener("click", () => {
    currentDate.setMonth(currentDate.getMonth() - 1);
    displayCalendar();
});

document.getElementById("nextMonth").addEventListener("click", () => {
    currentDate.setMonth(currentDate.getMonth() + 1);
    displayCalendar();
});



    const profileBtn = document.querySelector(".ICON");
const profileDropdown = document.getElementById("profileDropdown");

profileBtn?.addEventListener("click", (e) => {

    // Don't open profile dropdown when notification is clicked
    if(e.target.closest("#notificationBtn")) return;

    e.stopPropagation();
    profileDropdown.classList.toggle("show");

});

    document.getElementById("settingsBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        profileDropdown.classList.add("settings-open");
            document.getElementById("settingsStudentId").textContent = localStorage.getItem("studentId") || "--";
            document.getElementById("settingsName").textContent = localStorage.getItem("full_name") || "--";
        loadProfilePhoto();
    });

    document.getElementById("backBtn").addEventListener("click", () => {
        profileDropdown.classList.remove("settings-open");
    });

    document.addEventListener("click", () => {
        profileDropdown?.classList.remove("show");
    });

    document.getElementById("logoutBtn")?.addEventListener("click", () => {
        localStorage.clear();
        window.location.href = "LOGIN.html";
    });

async function muteSchedule(scheduleId){
    const studentId = localStorage.getItem("studentId");
        if(!studentId){
            alert("Student ID not found. Please log in again.");
            return;
        }

        try{
            const response = await fetch(`https://ayosched.onrender.com/api/student/schedules/${scheduleId}/mute?studentId=${studentId}`, {
                method: "POST",
                credentials: 'include'
            });
            const result = await response.json();
                if(!response.ok){
                    alert(result.message || "Unable to mute schedule.");
                    return;
                }
                alert("Schedule muted for today!");
            await loadStudentSchedules();
        }catch(error){
            console.error("Mute Schedule Error: ", error);
            alert("Unable to connect to the server.");
        }
}

async function deleteSchedule(scheduleId) {
    const studentId = localStorage.getItem("studentId");
        if(!confirm("Are you sure you want to delete this schedule?")){
            return;
        }

        try{
            const response = await fetch(`https://ayosched.onrender.com/api/student/schedules/${scheduleId}?studentId=${studentId}`,{
                method: "DELETE",
                credentials: 'include'
            });
            const result = await response.json();
                if(!response.ok){
                    alert(result.message || "Unable to delete schedule.");
                    return;
                }
            alert("Schedule deleted successfully!");
            await loadStudentSchedules();
        }catch(error){
            console.log("Delete Schedule Error: ", error);
            alert("Unable to connect to the server.");
        }
}

const stName = document.getElementById("stFullName");
const stEmail = document.getElementById("stEmail");
const stAvatar = document.getElementById("stAvatar");
const stDefaultAvatar = stAvatar ? stAvatar.innerHTML : "";
let stSaved = {name: "", email: ""};
    function fillSettingContent(){
        const name = localStorage.getItem("fullName") || "Student";
        document.getElementById("stDisplayName").textContent = name;
        document.getElementById("stStudentId").textContent = localStorage.getItem("studentId") || "--";
        stName.value = name;
        stEmail.value = localStorage.getItem("email") || "";
    }
    fillSettingContent();

    function stSetEditing(on){
        stName.disabled = !on;
        stEmail.disabled = !on;
        document.getElementById("stInfoActions").hidden = !on;
        document.getElementById("stEditBtn").hidden = on;
        if(on) stName.focus();
    }

    document.getElementById("stEditBtn")?.addEventListener("click", () => {
        stSaved = {name: stName.value, email: stEmail.value};
        stSetEditing(true);
    })

    document.getElementById("stCancelInfo")?.addEventListener("click", () => {
        stName.value = stSaved.name;
        stEmail.value = stSaved.email;
        stSetEditing(false);
    });

    document.getElementById("stSaveInfo")?.addEventListener("click", async () => {
    const name = stName.value.trim();
    const email = stEmail.value.trim();

    if (!name) {
        alert("Please enter your full name.");
        return;
    }

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
        alert("Please enter a valid email address.");
        return;
    }

    try {
        const response = await fetch("https://ayosched.onrender.com/api/student/profile", {
            method: "PUT",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                fullName: name,
                email: email
            })
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.message || "Unable to update profile.");
            return;
        }

        // Update displayed information
        stName.value = name;
        stEmail.value = email;
        document.getElementById("stDisplayName").textContent = name;

        // Update local storage
        localStorage.setItem("fullName", name);
        localStorage.setItem("firstName", name.split(/\s+/)[0]);
        localStorage.setItem("email", email);

        // Update saved values for Cancel
        stSaved = {
            name: name,
            email: email
        };

        stSetEditing(false);

        alert("Profile updated successfully!");

    } catch (error) {
        console.error("Profile update error:", error);
        alert("Unable to connect to the server.");
    }
});

    document.getElementById("stPhotoInput")?.addEventListener("change", async (e) => {
        const file = e.target.files[0];
            if (!file) return;

            if (!file.type.startsWith("image/")) {
                alert("Please choose an image file.");
                return;
            }

            if (file.size > 2 * 1024 * 1024) {
                alert("Please choose an image under 2 MB.");
                return;
            }

        const reader = new FileReader();

            reader.onload = async () => {
                try {
                    const response = await fetch("https://ayosched.onrender.com/api/student/photo", {
                        method: "PUT",
                        credentials: "include",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                        photo: reader.result,
                        photoType: file.type
                })
            });

            const result = await response.json();

            if (!response.ok) {
                alert(result.message || "Unable to save profile picture.");
                return;
            }

            stAvatar.innerHTML = `<img src="${reader.result}" alt="Profile picture">`;
            alert("Profile picture saved successfully!");

        } catch (error) {
            console.error("Photo upload error:", error);
            alert("Unable to connect to the server.");
        }
    };

    reader.readAsDataURL(file);
});

    document.getElementById("stRemovePhoto")?.addEventListener("click", () => {
        stAvatar.innerHTML = stDefaultAvatar;
        document.getElementById("stPhotoInput").value = "";
    });

    document.getElementById("stUpdatePw")?.addEventListener("click", async () => {
    const current = document.getElementById("stCurrentPw").value;
    const next = document.getElementById("stNewPw").value;
    const again = document.getElementById("stConfirmPw").value;
    const msg = document.getElementById("stPwMsg");

    const fail = (text) => {
        msg.textContent = text;
        msg.className = "st-msg error";
    };

    if (!current || !next || !again)
        return fail("Please fill in all password fields.");

    if (next.length < 8)
        return fail("New password must be at least 8 characters.");

    if (next !== again)
        return fail("New passwords do not match.");

    if (next === current)
        return fail("New password must be different from the current one.");

    try {
        const response = await fetch("https://ayosched.onrender.com/api/student/password", {
            method: "PUT",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                currentPassword: current,
                newPassword: next
            })
        });

        const result = await response.json();

        if (!response.ok) {
            return fail(result.message || "Unable to update password.");
        }

        msg.textContent = result.message;
        msg.className = "st-msg ok";

        ["stCurrentPw", "stNewPw", "stConfirmPw"].forEach(id => {
            document.getElementById(id).value = "";
        });

    } catch (error) {
        console.error("Password update error:", error);
        fail("Unable to connect to the server.");
    }
});

async function loadProfilePhoto() {
    try {
        const response = await fetch("https://ayosched.onrender.com/api/student/photo", {
            credentials: "include"
        });

        const result = await response.json();

        if (!response.ok) {
            console.error(result.message);
            return;
        }

        if (result.photo) {
            stAvatar.innerHTML = `<img src="${result.photo}" alt="Profile picture">`;
        } else {
            stAvatar.innerHTML = stDefaultAvatar;
        }

    } catch (error) {
        console.error("Loading profile photo failed:", error);
    }
}

const headerIcon = document.getElementById("profileBtn");
const headerIconDefault = headerIcon ? headerIcon.innerHTML : "";
    function fixPhotoSrc(src){
        const m = src.match(/^data:([^;]+);base64,(.+)$/);
        if(!m) return src;
        let text;
        try{text=atob(m[2]); }catch(e) {return src; }
        if(!text.startsWith("\\x")) return src;
        const hex = text.slice(2);
        const bytes = new Uint8Array(hex.length / 2);
        for(let i = 0; i < bytes.length; i++){
            bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
        }
        return URL.createObjectURL(new Blob([bytes], {type: m[1]}));
    }
    function syncHeaderPhoto(){
        if(!headerIcon || !stAvatar) return;
        const img = stAvatar.querySelector("img");
        if(!img){
            headerIcon.innerHTML = headerIconDefault;
            return;
        }
        const apply = () => {headerIcon.innerHTML = `<img src = "${img.src}" alt = "">`;};
        const fail = () => {
            const bad = img.src;
            console.warn("Photo failed to load. src starts with:", img.src.slice(0, 80));
                if(!img.dataset.retried){
                    img.dataset.retried = "1";
                    const fixed = fixPhotoSrc(bad);
                    if(fixed !== bad){
                        img.src = fixed;
                        return;
                    }
                }
            headerIcon.innerHTML = headerIconDefault;
            stAvatar.innerHTML = stDefaultAvatar;
        };
        if(img.complete){
            img.naturalWidth > 0 ? apply() : fail();
        }else{
            img.addEventListener("load", apply, {once: true});
            img.addEventListener("error", fail, {once: true});
        }
    }
    if(stAvatar){
        new MutationObserver(syncHeaderPhoto).observe(stAvatar, {childList: true});
    }
    loadProfilePhoto();

document.addEventListener("load", (e) => {
    const img = e.target;
    if(!img || img.tagName !== "IMG" || !img.closest("#stAvatar")) return;
    if(img.naturalWidth === 0) return;
    const header = document.getElementById("profileBtn");
    if(header) header.innerHTML = `<img src="${img.src}" alt = "">`;
}, true);

document.getElementById("stRemovePhoto")?.addEventListener("click", () => {
    const header = document.getElementById("profileBtn");
    if(header) header.innerHTML = headerIconDefault;
});

const goodName = document.getElementById("goodName");
    if(goodName){
        const first = localStorage.getItem("firstName") || (localStorage.getItem("full_name") || localStorage.getItem("fullName") || "").split(" ")[0];
            goodName.textContent = first || "User";
    }
    // Display logged-in user's role
const roleDisplay = document.getElementById("role");

if(roleDisplay){
    const userRole = localStorage.getItem("role") || "Student";

    roleDisplay.textContent =
        userRole.charAt(0).toUpperCase() + userRole.slice(1);
}

    // Load schedule types based on selected category
const scheduleCategorySelect = document.getElementById("scheduleCategory");
const scheduleTypeSelect = document.getElementById("scheduleType");

async function loadScheduleTypes() {
    const category = scheduleCategorySelect.value;

    scheduleTypeSelect.innerHTML =
        '<option value="">Select Schedule Type</option>';

    try {
        const response = await fetch(
            "https://ayosched.onrender.com/api/admin/priorities"
        );

        if (!response.ok) {
            throw new Error("Unable to load schedule types.");
        }

        const priorities = await response.json();

        priorities
            .filter(priority => priority.category === category)
            .forEach(priority => {
                const option = document.createElement("option");
                option.value = priority.schedule_type;
                option.textContent = priority.schedule_type;

                scheduleTypeSelect.appendChild(option);
            });

    } catch (error) {
        console.error("Schedule type loading error:", error);
    }
}

scheduleCategorySelect.addEventListener("change", loadScheduleTypes);

// Load the default category's schedule types
loadScheduleTypes();

document.addEventListener("click", async () => {
    unlockNotificationAudio();

    if(pendingNotificationSound){
        pendingNotificationSound = false;

        if(notificationAudio?.state === "suspended"){
            await notificationAudio.resume();
        }

        playNotificationSound();
    }
});


/* =========================================
   AyoSched - CUSTOM TIME PICKER
========================================= */

(function initCustomTimePickers() {

    const fields = [
        { id: "startTime", label: "Start Time" },
        { id: "endTime", label: "End Time" }
    ];

    let activePicker = null;
    let selectedTime = null;

    const popup = document.createElement("div");
    popup.className = "custom-time-popup";
    popup.style.display = "none";

    document.body.appendChild(popup);

    function getTimeParts(value) {

        if (!value) {
            return {
                hour: "08",
                minute: "00",
                period: "AM"
            };
        }

        const [h, m] = value.split(":");
        const hour = Number(h);

        return {
            hour: String(hour % 12 || 12).padStart(2, "0"),
            minute: m,
            period: hour >= 12 ? "PM" : "AM"
        };
    }

    function formatSelectedTime() {
        return `${selectedTime.hour}:${selectedTime.minute} ${selectedTime.period}`;
    }

    function createOptions(part, values) {

        return values.map(value => `
            <button
                type="button"
                class="custom-time-option ${
                    selectedTime[part] === value ? "selected" : ""
                }"
                data-part="${part}"
                data-value="${value}">
                ${value}
            </button>
        `).join("");
    }

    function renderPicker() {

        popup.innerHTML = `
            <div class="custom-time-header">
                <h3>${activePicker.label}</h3>

                <button type="button" data-action="cancel">
                    &times;
                </button>
            </div>

            <div class="custom-time-preview">
                <span>${formatSelectedTime()}</span>
            </div>

            <div class="custom-time-columns">

                <div class="custom-time-column">
                    <span class="custom-time-column-label">HOUR</span>

                    <div class="custom-time-options">
                        ${createOptions(
                            "hour",
                            Array.from(
                                {length: 12},
                                (_, i) => String(i + 1).padStart(2, "0")
                            )
                        )}
                    </div>
                </div>

                <div class="custom-time-column">
                    <span class="custom-time-column-label">MINUTE</span>

                    <div class="custom-time-options">
                        ${createOptions(
                            "minute",
                            Array.from(
                                {length: 60},
                                (_, i) => String(i).padStart(2, "0")
                            )
                        )}
                    </div>
                </div>

                <div class="custom-time-column">
                    <span class="custom-time-column-label">PERIOD</span>

                    <div class="custom-time-options">
                        ${createOptions("period", ["AM", "PM"])}
                    </div>
                </div>

            </div>

            <div class="custom-time-actions">

                <button
                    type="button"
                    class="custom-time-cancel"
                    data-action="cancel">
                    Cancel
                </button>

                <button
                    type="button"
                    class="custom-time-confirm"
                    data-action="confirm">
                    Confirm Time
                </button>

            </div>
        `;
    }

    function openPicker(input, trigger, label) {

        activePicker = { input, trigger, label };

        selectedTime = getTimeParts(input.value);

        renderPicker();

        popup.style.display = "block";

        const rect = trigger.getBoundingClientRect();

        const popupWidth = popup.offsetWidth;
        const popupHeight = popup.offsetHeight;

        let left = rect.left;
        let top = rect.bottom + 8;

        if (left + popupWidth > window.innerWidth - 12) {
            left = window.innerWidth - popupWidth - 12;
        }

        if (left < 12) left = 12;

        if (top + popupHeight > window.innerHeight - 12) {
            top = rect.top - popupHeight - 8;
        }

        if (top < 12) {
            top = 12;
        }

        popup.style.left = `${left}px`;
        popup.style.top = `${top}px`;

        // Scroll selected minute into view
        const selectedMinute = popup.querySelector(
            '[data-part="minute"].selected'
        );

        selectedMinute?.scrollIntoView({
            block: "center"
        });
    }

    function closePicker() {
        popup.style.display = "none";
        activePicker = null;
    }

    // Initialize both time fields
    fields.forEach(field => {

        const input = document.getElementById(field.id);

        if (!input) return;

        input.classList.add("native-time-input");

        const trigger = document.createElement("button");

        trigger.type = "button";
        trigger.className = "custom-time-trigger";

        trigger.innerHTML = `
            <span class="time-placeholder">Select ${field.label}</span>
            <i class="fa-regular fa-clock"></i>
        `;

        input.insertAdjacentElement("afterend", trigger);

        function updateDisplay() {

            trigger.innerHTML = input.value
                ? `<span>${formatTime(input.value)}</span>
                   <i class="fa-regular fa-clock"></i>`
                : `<span class="time-placeholder">Select ${field.label}</span>
                   <i class="fa-regular fa-clock"></i>`;
        }

        trigger.addEventListener("click", event => {

            event.stopPropagation();

            if (
                activePicker?.input === input &&
                popup.style.display === "block"
            ) {
                closePicker();
                return;
            }

            openPicker(input, trigger, field.label);
        });

        input.addEventListener("change", updateDisplay);

        updateDisplay();

    });

    // Handle option selection and popup buttons
    popup.addEventListener("click", event => {

        event.stopPropagation();

        const option = event.target.closest(".custom-time-option");

        if (option) {

            const part = option.dataset.part;
            const value = option.dataset.value;

            selectedTime[part] = value;

            renderPicker();

            const selected = popup.querySelector(
                `[data-part="${part}"].selected`
            );

            selected?.scrollIntoView({
                block: "center"
            });

            return;
        }

        const action = event.target.closest("[data-action]");

        if (!action) return;

        if (action.dataset.action === "cancel") {
            closePicker();
            return;
        }

        if (action.dataset.action === "confirm") {

            let hour = Number(selectedTime.hour);

            if (selectedTime.period === "PM" && hour !== 12) {
                hour += 12;
            }

            if (selectedTime.period === "AM" && hour === 12) {
                hour = 0;
            }

            const value =
                `${String(hour).padStart(2, "0")}:${selectedTime.minute}`;

            activePicker.input.value = value;

            activePicker.input.dispatchEvent(
                new Event("input", { bubbles: true })
            );

            activePicker.input.dispatchEvent(
                new Event("change", { bubbles: true })
            );

            closePicker();
        }
    });

    // Close when clicking outside
    document.addEventListener("click", event => {

        if (popup.style.display === "none") return;

        if (
            !popup.contains(event.target) &&
            !event.target.closest(".custom-time-trigger")
        ) {
            closePicker();
        }
    });

    // Close when scrolling or resizing
    window.addEventListener("resize", closePicker);

    window.addEventListener("scroll", closePicker, true);

    // Update display after schedule form reset
    const form = document.getElementById("scheduleForm");

    form?.addEventListener("reset", () => {

        setTimeout(() => {

            fields.forEach(field => {

                const input = document.getElementById(field.id);

                if (!input) return;

                const trigger = input.nextElementSibling;

                if (trigger?.classList.contains("custom-time-trigger")) {

                    trigger.innerHTML = `
                        <span class="time-placeholder">
                            Select ${field.label}
                        </span>
                        <i class="fa-regular fa-clock"></i>
                    `;
                }
            });

            closePicker();

        }, 0);
    });

})();

// =====================================
// AyoSched Custom Time Picker
// =====================================

document.querySelectorAll("[data-time-picker]").forEach(picker => {

    const hiddenInput = picker.querySelector("input[type='hidden']");
    const trigger = picker.querySelector(".time-picker-trigger");
    const display = picker.querySelector("[data-time-value]");
    const hourContainer = picker.querySelector("[data-hours]");
    const minuteContainer = picker.querySelector("[data-minutes]");
    const panel = picker.querySelector(".time-picker-panel");

    let selectedHour = "08";
    let selectedMinute = "00";
    let selectedPeriod = "AM";

    let savedSelection = null;

    function createOptions() {

        hourContainer.innerHTML = "";
        minuteContainer.innerHTML = "";

        // Generate hours
        for (let i = 1; i <= 12; i++) {
            const value = String(i).padStart(2, "0");

            const button = document.createElement("button");
            button.type = "button";
            button.textContent = value;

            button.addEventListener("click", () => {
                selectedHour = value;
                updateSelection();
            });

            hourContainer.appendChild(button);
        }

        // Generate minutes
        for (let i = 0; i < 60; i++) {
            const value = String(i).padStart(2, "0");

            const button = document.createElement("button");
            button.type = "button";
            button.textContent = value;

            button.addEventListener("click", () => {
                selectedMinute = value;
                updateSelection();
            });

            minuteContainer.appendChild(button);
        }

        // AM / PM selection
        picker.querySelectorAll("[data-period]").forEach(button => {
            button.addEventListener("click", () => {
                selectedPeriod = button.dataset.period;
                updateSelection();
            });
        });

        updateSelection();
    }

    function updateSelection() {

        hourContainer.querySelectorAll("button").forEach(button => {
            button.classList.toggle(
                "selected",
                button.textContent === selectedHour
            );
        });

        minuteContainer.querySelectorAll("button").forEach(button => {
            button.classList.toggle(
                "selected",
                button.textContent === selectedMinute
            );
        });

        picker.querySelectorAll("[data-period]").forEach(button => {
            button.classList.toggle(
                "selected",
                button.dataset.period === selectedPeriod
            );
        });
    }

    function openPicker() {

        document.querySelectorAll("[data-time-picker]").forEach(other => {
            if (other !== picker) {
                other.classList.remove("active");
            }
        });

        savedSelection = {
            hour: selectedHour,
            minute: selectedMinute,
            period: selectedPeriod
        };

        if (hiddenInput.value) {
            const [h, m] = hiddenInput.value.split(":").map(Number);

            selectedPeriod = h >= 12 ? "PM" : "AM";
            selectedHour = String(h % 12 || 12).padStart(2, "0");
            selectedMinute = String(m).padStart(2, "0");
        }

        updateSelection();

        picker.classList.add("active");
    }

    function closePicker() {
        picker.classList.remove("active");
    }

    trigger.addEventListener("click", event => {
        event.stopPropagation();

        if (picker.classList.contains("active")) {
            closePicker();
        } else {
            openPicker();
        }
    });

    // Confirm selected time
    picker.querySelector(".time-confirm").addEventListener("click", () => {

        let hour = Number(selectedHour);

        if (selectedPeriod === "PM" && hour !== 12) {
            hour += 12;
        }

        if (selectedPeriod === "AM" && hour === 12) {
            hour = 0;
        }

        const formattedHour = String(hour).padStart(2, "0");

        // Preserve HH:mm format for your existing JavaScript
        hiddenInput.value = `${formattedHour}:${selectedMinute}`;

        display.textContent =
            `${selectedHour}:${selectedMinute} ${selectedPeriod}`;

        closePicker();

        hiddenInput.dispatchEvent(new Event("change", {
            bubbles: true
        }));
    });

    // Cancel selection
    picker.querySelector(".time-cancel").addEventListener("click", () => {

        if (savedSelection) {
            selectedHour = savedSelection.hour;
            selectedMinute = savedSelection.minute;
            selectedPeriod = savedSelection.period;
        }

        updateSelection();
        closePicker();
    });

    // Initialize picker
    createOptions();

    // Update display if a time already exists
    if (hiddenInput.value) {
        const [h, m] = hiddenInput.value.split(":").map(Number);

        selectedPeriod = h >= 12 ? "PM" : "AM";
        selectedHour = String(h % 12 || 12).padStart(2, "0");
        selectedMinute = String(m).padStart(2, "0");

        display.textContent =
            `${selectedHour}:${selectedMinute} ${selectedPeriod}`;
    }

    // Prevent clicks inside the panel from closing it
    panel.addEventListener("click", event => {
        event.stopPropagation();
    });

});

// Close picker when clicking outside
document.addEventListener("click", event => {

    if (!event.target.closest("[data-time-picker]")) {
        document.querySelectorAll("[data-time-picker]").forEach(picker => {
            picker.classList.remove("active");
        });
    }

});

// Reset custom picker displays when the schedule form is cleared
document.getElementById("scheduleForm")?.addEventListener("reset", () => {

    setTimeout(() => {
        document.querySelectorAll("[data-time-picker]").forEach(picker => {
            const input = picker.querySelector("input[type='hidden']");
            const display = picker.querySelector("[data-time-value]");

            input.value = "";
            display.textContent = input.id === "startTime"
                ? "Select Start Time"
                : "Select End Time";

            picker.classList.remove("active");
        });
    }, 0);

});
