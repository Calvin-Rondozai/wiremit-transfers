const find = (id) => document.getElementById(id);
const currentStatus = () =>
  document.querySelector("input[name=status]:checked").value;
const PAGE_SIZE = 4;
let transfers = [];
let page = 0;

const icon = (path) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const CIRCLE = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z";
const ICONS = {
  "": "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  PENDING: CIRCLE + "M12 7v5l3 2",
  PAID: CIRCLE + "M8 12l3 3 5-6",
  FAILED: CIRCLE + "M9 9l6 6M15 9l-6 6",
  CANCELLED: CIRCLE + "M6 6l12 12",
};

// green for success, red when isBad is true
function showMessage(text, isBad) {
  find("message").textContent = text;
  find("message").className = isBad ? "bad" : "";
}

async function getJson(url) {
  const response = await fetch(url);
  return response.json();
}

// makes an element with some text in it
function make(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

async function loadRecipients() {
  const people = await getJson(
    `/customers/${find("customer").value}/recipients`,
  );
  find("recipient").replaceChildren(
    ...people.map((p) => new Option(p.name, p.id)),
  );
  if (people.length === 0)
    find("recipient").add(new Option("No saved recipients", ""));
}

// show the fee and total before sending
async function showPreview() {
  const amount = find("amount").value;
  find("preview").hidden = true;
  if (!amount) return;
  const response = await fetch(`/fees?amount=${amount}`);
  const result = await response.json();
  if (!response.ok || amount !== find("amount").value) return; // invalid, or still typing
  find("fee").textContent = `$${result.fee}`;
  find("total").textContent = `$${result.total}`;
  find("preview").hidden = false;
}

async function loadHistory() {
  const query = new URLSearchParams({
    status: currentStatus(),
    search: find("search").value,
  });
  transfers = await getJson(`/transfers?${query}`);
  page = 0;
  showPage();
}

function showPage() {
  const start = page * PAGE_SIZE;
  const shown = transfers.slice(start, start + PAGE_SIZE);
  find("history").replaceChildren(...shown.map(makeRow));
  if (shown.length === 0)
    find("history").append(make("li", "No transfers to show."));
  find("count").textContent = shown.length
    ? `Showing ${start + 1} to ${start + shown.length} of ${transfers.length}`
    : "";
  find("prev").disabled = page === 0;
  find("next").disabled = start + PAGE_SIZE >= transfers.length;
}

// builds one line of the history list
function makeRow(t) {
  const initials = t.recipientName
    .split(" ")
    .map((word) => word[0])
    .join("");
  const avatar = make("span", initials, "avatar");

  const date = new Date(t.createdAt).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const who = make("div", `To ${t.recipientName}`, "who");
  who.append(make("small", `From ${t.customerName}`), make("small", date));

  const money = make("div", `$${t.amount}`, "right");
  money.append(make("small", `Fee $${t.fee}, total $${t.total}`));

  const badge = make("span", "", `badge ${t.status}`);
  badge.innerHTML = icon(ICONS[t.status]);
  badge.append(t.status[0] + t.status.slice(1).toLowerCase());
  const state = make("div", "", "state");
  state.append(badge);
  if (t.status === "PENDING") {
    const button = make("button", "Cancel", "cancel");
    button.onclick = () => cancelTransfer(t.id);
    state.append(button);
  }

  const row = make("li");
  row.append(avatar, who, money, state);
  return row;
}

async function cancelTransfer(id) {
  if (!confirm("Cancel this transfer?")) return;
  const response = await fetch(`/transfers/${id}/cancel`, { method: "PATCH" });
  const result = await response.json();
  showMessage(response.ok ? "Transfer cancelled." : result.error, !response.ok);
  loadHistory();
}

// send money
find("form").onsubmit = async (event) => {
  event.preventDefault(); // stop the page reloading
  find("send").disabled = true; // stops a double click sending twice
  const response = await fetch("/transfers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customerId: Number(find("customer").value),
      recipientId: Number(find("recipient").value),
      amount: Number(find("amount").value),
    }),
  });
  const result = await response.json();
  find("send").disabled = false;

  if (!response.ok) return showMessage(result.error, true);
  const to = find("recipient").selectedOptions[0].text;
  showMessage(
    `Transfer to ${to} created and pending. Total $${result.total}, including a $${result.fee} fee.`,
  );
  find("amount").value = "";
  find("preview").hidden = true;
};

find("customer").onchange = () => {
  showMessage("");
  loadRecipients();
};
find("amount").oninput = showPreview;
find("search").oninput = loadHistory;
find("prev").onclick = () => {
  page -= 1;
  showPage();
};
find("next").onclick = () => {
  page += 1;
  showPage();
};

// status filters, each with its icon
document.querySelectorAll("input[name=status]").forEach((tab) => {
  tab.nextElementSibling.insertAdjacentHTML(
    "afterbegin",
    icon(ICONS[tab.value]),
  );
  tab.onchange = loadHistory;
});

// top tabs: show one page and hide the other
document.querySelectorAll("nav button").forEach((tab) => {
  tab.onclick = () => {
    document
      .querySelectorAll("nav button")
      .forEach((b) => b.classList.toggle("active", b === tab));
    document
      .querySelectorAll("section")
      .forEach((s) => (s.hidden = s.id !== tab.dataset.page));

    const onHistory = tab.dataset.page === "history-page";
    document.body.classList.toggle("history", onHistory); // wider card
    find("title").innerHTML = onHistory
      ? "Track your <span>transfers.</span>"
      : "Send money <span>in seconds.</span>";

    showMessage("");
    if (onHistory) loadHistory();
  };
});

async function start() {
  const customers = await getJson("/customers");
  find("customer").replaceChildren(
    ...customers.map((c) => new Option(c.name, c.id)),
  );
  loadRecipients();
}

start();
