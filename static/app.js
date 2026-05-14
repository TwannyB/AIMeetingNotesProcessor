// Vanilla JS + fetch. No framework, no build step -- the whole file runs
// top to bottom and only touches the DOM elements declared in index.html.

const $ = (id) => document.getElementById(id); //function to get the element by id, for example $ turns "notes" into document.getElementById("notes")

const els = {
  notes:        $("notes"),
  analyze:      $("analyze"),
  example:      $("example"),
  status:       $("status"),
  error:        $("error"),
  results:      $("results"),
  summary:      $("summary"),
  actionItems:  $("action-items"),
  deadlines:    $("deadlines"),
  emailSubject: $("email-subject"),
  emailBody:    $("email-body"),
  copyEmail:    $("copy-email"),
}; //object to store the elements by id, for example 

els.analyze.addEventListener("click", analyze); //event listener to call the analyze function when the analyze button is clicked
els.copyEmail.addEventListener("click", copyEmail); //event listener to call the copyEmail function when the copy email button is clicked
els.example.addEventListener("click", loadExample);

const EXAMPLE_NOTES = `Weekly product sync - Tues morning
Present: Priya (PM), Marcus (eng lead), Jenna (design), Tomás (QA)

Priya: kicked off - we need to lock the v2 onboarding scope before the end of the sprint. Marcus pushed back, said the auth refactor is bleeding into next week, maybe longer.
Marcus: "honestly I can't promise anything until I see what the SSO vendor sends back." Will chase them again - sometime this week hopefully.
Jenna: showed the new empty-state mocks. Team liked them. She'll hand off the Figma to eng by Thursday-ish, Friday at the latest.
Tomás: flagged that the regression suite is still failing on Safari. Needs someone from eng to pair with him - Marcus said he'd find someone, didn't say who.

Other stuff:
- Priya to send the updated PRD to stakeholders before the exec review (next Monday??)
- We never decided who's writing the release notes. Jenna volunteered but only if eng confirms scope by EOW.
- Marcus: "let's revisit pricing copy next sync, not today"
- Tomás needs access to the staging analytics dashboard - Priya will ping IT

Ended ~10 mins over. Next sync same time next week.`;

function loadExample() {
  els.notes.value = EXAMPLE_NOTES;
  els.notes.focus();
}

async function analyze() {
  const notes = els.notes.value.trim(); //get the value of the notes textarea and trim any whitespace
  if (!notes) { 
    showError("Paste some meeting notes first."); //show an error message if the notes are empty
    return; //return if the notes are empty
  }

  setBusy(true); //set the busy state to true, this will disable the analyze button and show the analyzing status
  hideError(); //hide the error message
  els.results.hidden = true; //hide the results section

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes }),
    }); 

    const data = await res.json(); //extracts the JSON data from the response
    if (!res.ok) { //if the response is not ok, show an error message
      showError(data.error || `Request failed with status ${res.status}`); //show an error message with the error or the status code
      return; //return if the response is not ok
    }

    render(data); //render the data
  } catch (err) { //catch any errors
    showError(`Network error: ${err.message}`); //show an error message with the error message
  } finally {
    setBusy(false); //set the busy state to false, this will enable the analyze button and hide the analyzing status
  }
}

function render(data) { 
  els.summary.textContent = data.summary || "(no summary returned)"; //set the summary text to the summary or "(no summary returned)" if there is no summary

  els.actionItems.innerHTML = ""; //clear the action items list in case it was previously populated
  if (!data.action_items || data.action_items.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No action items detected.";
    els.actionItems.appendChild(li);
  } else {
    for (const item of data.action_items) {
      const li = document.createElement("li");
      // `textContent` -- not innerHTML -- prevents any HTML in the model
      // output from being interpreted as markup.
      li.textContent = item.owner ? `${item.owner}: ${item.task}` : item.task;
      els.actionItems.appendChild(li);
    }
  }

  els.deadlines.innerHTML = "";
  if (!data.deadlines || data.deadlines.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 2;
    td.textContent = "No deadlines detected.";
    tr.appendChild(td);
    els.deadlines.appendChild(tr);
  } else {
    for (const d of data.deadlines) {
      const tr = document.createElement("tr");
      const what = document.createElement("td");
      const when = document.createElement("td");
      what.textContent = d.what;
      when.textContent = d.when;
      tr.append(what, when);
      els.deadlines.appendChild(tr);
    }
  }

  const email = data.follow_up_email || { subject: "", body: "" };
  els.emailSubject.textContent = email.subject;
  els.emailBody.textContent = email.body;

  els.results.hidden = false;
}

async function copyEmail() {
  const text = `Subject: ${els.emailSubject.textContent}\n\n${els.emailBody.textContent}`;
  try {
    await navigator.clipboard.writeText(text);
    els.copyEmail.textContent = "Copied!";
    setTimeout(() => (els.copyEmail.textContent = "Copy email"), 1500);
  } catch {
    showError("Couldn't access the clipboard. Select and copy manually.");
  }
}

function setBusy(busy) {
  els.analyze.disabled = busy;
  els.status.textContent = busy ? "Analyzing…" : ""; //if the busy state is true, show "Analyzing…", otherwise show an empty string
}

function showError(msg) {
  els.error.textContent = msg;
  els.error.hidden = false;
}

function hideError() {
  els.error.hidden = true;
  els.error.textContent = "";
}
