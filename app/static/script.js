const find = (id) => document.getElementById(id);
const currentStatus = () =>
  document.querySelector("input[name=status]:checked").value;
let names = {}; // recipient id -> name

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
function make(tag, text, className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

async function loadCustomer() {
  const id = find("customer").value;
  const people = await getJson(`/customers/${id}/recipients`);
  names = Object.fromEntries(people.map((p) => [p.id, p.name]));
  find("recipient").replaceChildren(
    ...people.map((p) => new Option(p.name, p.id)),
  );
  if (people.length === 0)
    find("recipient").add(new Option("No saved recipients", ""));
  await loadHistory();
}

async function loadHistory() {
  let url = `/customers/${find("customer").value}/transfers`;
  if (currentStatus()) url += `?status=${currentStatus()}`;
  const transfers = await getJson(url);
  find("history").replaceChildren(...transfers.map(makeRow));
  if (transfers.length === 0)
    find("history").append(make("li", "No transfers to show."));
}

// builds one line of the history list
function makeRow(t) {
  const left = make("div", `To ${names[t.recipientId]}`);
  const date = new Date(t.createdAt).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const status = t.status[0] + t.status.slice(1).toLowerCase();
  left.append(make("small", `${date}, ${status}`, t.status));

  const right = make("div", `$${t.amount}`, "right");
  right.append(make("small", `Fee $${t.fee}, total $${t.total}`));
  if (t.status === "PENDING") {
    const button = make("button", "Cancel", "cancel");
    button.onclick = () => cancelTransfer(t.id);
    right.append(button);
  }

  const row = document.createElement("li");
  row.append(left, right);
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
    `Transfer to ${to} created. You pay $${result.total}, including a $${result.fee} fee.`,
  );
  find("amount").value = "";
  loadHistory();
};

find("customer").onchange = () => {
  showMessage("");
  loadCustomer();
};

document
  .querySelectorAll("input[name=status]")
  .forEach((tab) => (tab.onchange = loadHistory));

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
    loadHistory();
  };
});

async function start() {
  const customers = await getJson("/customers");
  find("customer").replaceChildren(
    ...customers.map((c) => new Option(c.name, c.id)),
  );
  loadCustomer();
}

start();
