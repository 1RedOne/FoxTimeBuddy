const timezoneSearch = document.getElementById("timezoneSearch");
const myTimezoneInput = document.getElementById("myTimezoneInput");
const timezoneList = document.getElementById("timezoneList");
const addTimezoneBtn = document.getElementById("addTimezoneBtn");
const syncBtn = document.getElementById("syncBtn");

const laterInput = document.getElementById("laterInput");
const centerInput = document.getElementById("centerInput");
const earlierInput = document.getElementById("earlierInput");

const laterCards = document.getElementById("laterCards");
const centerCards = document.getElementById("centerCards");
const earlierCards = document.getElementById("earlierCards");
const cardTemplate = document.getElementById("timezoneCardTemplate");

const allTimezones = Intl.supportedValuesOf("timeZone");
const friendlyNames = new Map();
const timezoneAliases = new Map([
  ["la", "America/Los_Angeles"],
  ["losangeles", "America/Los_Angeles"],
  ["redmond", "America/Los_Angeles"],
  ["seattle", "America/Los_Angeles"],
  ["krakow", "Europe/Warsaw"],
  ["nyc", "America/New_York"],
  ["newyorkcity", "America/New_York"],
  ["atl", "America/New_York"],
  ["atlanta", "America/New_York"]
]);

const aliasDisplayNames = new Map([
  ["la", "Los Angeles"],
  ["losangeles", "Los Angeles"],
  ["redmond", "Redmond"],
  ["seattle", "Seattle"],
  ["krakow", "Krakow"],
  ["nyc", "NYC"],
  ["newyorkcity", "New York"],
  ["atl", "Atlanta"],
  ["atlanta", "Atlanta"]
]);

const appState = {
  selected: new Map(),
  myTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone
};

initialize();

function initialize() {
  fillTimezoneDatalist();
  myTimezoneInput.value = appState.myTimezone;
  centerInput.value = "12:00";
  ensureZoneAdded(appState.myTimezone);
  seedDefaults();
  renderCards();
  refreshCurrentTimes();

  addTimezoneBtn.addEventListener("click", onAddTimezone);
  myTimezoneInput.addEventListener("change", onChangeMyTimezone);
  myTimezoneInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      onChangeMyTimezone();
    }
  });
  timezoneSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      onAddTimezone();
    }
  });

  syncBtn.addEventListener("click", syncTimes);
  centerInput.addEventListener("input", () => {
    clearOtherInputs("center");
  });
  centerInput.addEventListener("keydown", onTimeInputKeydown);
  laterInput.addEventListener("input", () => {
    clearOtherInputs("later");
  });
  laterInput.addEventListener("keydown", onTimeInputKeydown);
  earlierInput.addEventListener("input", () => {
    clearOtherInputs("earlier");
  });
  earlierInput.addEventListener("keydown", onTimeInputKeydown);

  setInterval(refreshCurrentTimes, 1000 * 30);
}

function fillTimezoneDatalist() {
  const sorted = allTimezones
    .slice()
    .sort((a, b) => getFriendlyName(a).localeCompare(getFriendlyName(b)));

  for (const timezone of sorted) {
    const option = document.createElement("option");
    option.value = timezone;
    option.label = getFriendlyName(timezone);
    timezoneList.appendChild(option);
  }
}

function getFriendlyName(timezone) {
  if (friendlyNames.has(timezone)) {
    return friendlyNames.get(timezone);
  }

  const parts = timezone.split("/");
  const city = parts[parts.length - 1].replaceAll("_", " ");
  const region = parts.length > 1 ? parts[0].replaceAll("_", " ") : "";
  const value = region ? `${city}, ${region}` : city;
  friendlyNames.set(timezone, value);
  return value;
}

function getDisplayCityName(timeZone) {
  const parts = timeZone.split("/");
  return parts[parts.length - 1].replaceAll("_", " ");
}

function ensureZoneAdded(timeZone, displayCityName = null) {
  if (!allTimezones.includes(timeZone)) {
    return;
  }

  const existing = appState.selected.get(timeZone);
  const resolvedDisplayCityName = displayCityName || getDisplayCityName(timeZone);

  if (existing) {
    if (displayCityName) {
      existing.displayCityName = displayCityName;
    }
    return;
  }

  appState.selected.set(timeZone, {
    timeZone,
    displayCityName: resolvedDisplayCityName,
    targetTime: "",
    targetTimeFull: ""
  });
}

function seedDefaults() {
  ensureZoneAdded("Europe/Warsaw", "Krakow");
  ensureZoneAdded("America/Los_Angeles", "Redmond");
}

function onChangeMyTimezone() {
  const inputValue = myTimezoneInput.value.trim();
  if (!inputValue) {
    myTimezoneInput.value = appState.myTimezone;
    return;
  }

  const chosen = resolveTimezoneInput(inputValue);
  if (!chosen) {
    myTimezoneInput.setCustomValidity("Timezone not found in browser list.");
    myTimezoneInput.reportValidity();
    myTimezoneInput.value = appState.myTimezone;
    return;
  }

  myTimezoneInput.setCustomValidity("");
  appState.myTimezone = chosen.timeZone;
  myTimezoneInput.value = chosen.timeZone;
  ensureZoneAdded(chosen.timeZone, chosen.displayCityName);
  renderCards();
  refreshCurrentTimes();
}

function onAddTimezone() {
  const inputValue = timezoneSearch.value.trim();
  if (!inputValue) {
    return;
  }

  const chosen = resolveTimezoneInput(inputValue);
  if (!chosen) {
    timezoneSearch.setCustomValidity("Timezone not found in browser list.");
    timezoneSearch.reportValidity();
    return;
  }

  timezoneSearch.setCustomValidity("");
  ensureZoneAdded(chosen.timeZone, chosen.displayCityName);
  timezoneSearch.value = "";
  renderCards();
  refreshCurrentTimes();
}

function resolveTimezoneInput(inputValue) {
  const normalized = normalizeAliasKey(inputValue);
  const aliasMatch = timezoneAliases.get(normalized);
  if (aliasMatch) {
    return {
      timeZone: aliasMatch,
      displayCityName: aliasDisplayNames.get(normalized) || getDisplayCityName(aliasMatch)
    };
  }

  const directMatch = allTimezones.find((zone) => zone.toLowerCase() === inputValue.toLowerCase());
  if (directMatch) {
    return {
      timeZone: directMatch,
      displayCityName: getDisplayCityName(directMatch)
    };
  }

  const partialMatch = allTimezones.find((zone) => {
    const friendly = getFriendlyName(zone).toLowerCase();
    return friendly.includes(inputValue.toLowerCase());
  });

  if (partialMatch) {
    return {
      timeZone: partialMatch,
      displayCityName: getDisplayCityName(partialMatch)
    };
  }

  return null;
}

function normalizeAliasKey(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function clearOtherInputs(source) {
  if (source !== "center") {
    centerInput.value = "";
  }
  if (source !== "later") {
    laterInput.value = "";
  }
  if (source !== "earlier") {
    earlierInput.value = "";
  }
}

function onTimeInputKeydown(event) {
  if (event.key !== "Enter") {
    return;
  }

  event.preventDefault();
  syncTimes();
}

function renderCards() {
  laterCards.innerHTML = "";
  centerCards.innerHTML = "";
  earlierCards.innerHTML = "";

  const zones = [...appState.selected.values()].sort((a, b) => {
    const diff = getOffsetMinutes(a.timeZone) - getOffsetMinutes(b.timeZone);
    if (diff !== 0) {
      return diff;
    }
    return a.displayCityName.localeCompare(b.displayCityName);
  });

  for (const zoneData of zones) {
    const card = buildCard(zoneData);
    const column = classifyColumn(zoneData.timeZone);
    column.appendChild(card);
  }
}

function buildCard(zoneData) {
  const fragment = cardTemplate.content.cloneNode(true);
  const card = fragment.querySelector(".timezone-card");
  const zoneName = fragment.querySelector(".zone-name");
  const currentTime = fragment.querySelector(".current-time");
  const targetTime = fragment.querySelector(".target-time");
  const removeBtn = fragment.querySelector(".remove-btn");

  const isMine = zoneData.timeZone === appState.myTimezone;
  setFieldValue(zoneName, zoneData.displayCityName);
  zoneName.title = zoneData.timeZone;
  zoneName.setAttribute("aria-label", `Timezone ${zoneData.timeZone}`);
  const currentLabels = getTimeLabels(new Date(), zoneData.timeZone);
  setFieldValue(currentTime, currentLabels.shortLabel);
  currentTime.title = currentLabels.fullLabel;
  setFieldValue(targetTime, zoneData.targetTime || "--:--");
  targetTime.title = zoneData.targetTimeFull || "";

  if (isMine) {
    removeBtn.disabled = true;
    removeBtn.title = "Cannot remove your own timezone";
  } else {
    removeBtn.addEventListener("click", () => {
      appState.selected.delete(zoneData.timeZone);
      renderCards();
      refreshCurrentTimes();
    });
  }

  card.dataset.timezone = zoneData.timeZone;
  card.title = zoneData.timeZone;
  return card;
}

function classifyColumn(timezone) {
  const myOffset = getOffsetMinutes(appState.myTimezone);
  const zoneOffset = getOffsetMinutes(timezone);

  if (timezone === appState.myTimezone) {
    return centerCards;
  }

  if (zoneOffset > myOffset) {
    return laterCards;
  }

  if (zoneOffset < myOffset) {
    return earlierCards;
  }

  return laterCards;
}

function getOffsetMinutes(timezone, date = new Date()) {
  const dateInZone = new Date(date.toLocaleString("en-US", { timeZone: timezone }));
  const utcDate = new Date(date.toLocaleString("en-US", { timeZone: "UTC" }));
  return Math.round((dateInZone - utcDate) / 60000);
}

function getTimeLabels(date, timezone) {
  const shortLabel = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(date);

  const values = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  const fullLabel = `${values.weekday} ${values.day} ${values.month}, ${values.hour}:${values.minute}`;

  return {
    shortLabel,
    fullLabel
  };
}

function refreshCurrentTimes() {
  for (const zoneData of appState.selected.values()) {
    const card = document.querySelector(`.timezone-card[data-timezone="${escapeQuotes(zoneData.timeZone)}"]`);
    if (!card) {
      continue;
    }

    const zoneName = card.querySelector(".zone-name");
    const currentTime = card.querySelector(".current-time");
    const targetTime = card.querySelector(".target-time");

    setFieldValue(zoneName, zoneData.displayCityName);
    zoneName.title = zoneData.timeZone;
    const currentLabels = getTimeLabels(new Date(), zoneData.timeZone);
    setFieldValue(currentTime, currentLabels.shortLabel);
    currentTime.title = currentLabels.fullLabel;
    setFieldValue(targetTime, zoneData.targetTime || "--:--");
    targetTime.title = zoneData.targetTimeFull || "";
  }
}

function setFieldValue(element, value) {
  if (!element) {
    return;
  }

  if ("value" in element) {
    element.value = value;
    return;
  }

  element.textContent = value;
}

function escapeQuotes(value) {
  return value.replaceAll('"', '\\"');
}

function syncTimes() {
  const source = findSourceInput();
  if (!source) {
    return;
  }

  const [hourString, minuteString] = source.value.split(":");
  const sourceHour = Number(hourString);
  const sourceMinute = Number(minuteString);

  const now = new Date();
  const sourceParts = getDatePartsInZone(source.timezone, now);
  const sourceDate = new Date(Date.UTC(sourceParts.year, sourceParts.month - 1, sourceParts.day, sourceHour, sourceMinute));
  const utcMillis = sourceDate.getTime() - getOffsetMinutes(source.timezone, now) * 60000;
  const utcDate = new Date(utcMillis);

  for (const zoneData of appState.selected.values()) {
    const targetLabels = getTimeLabels(utcDate, zoneData.timeZone);
    zoneData.targetTime = targetLabels.shortLabel;
    zoneData.targetTimeFull = targetLabels.fullLabel;
  }

  refreshCurrentTimes();
}

function findSourceInput() {
  if (centerInput.value) {
    return { timezone: appState.myTimezone, value: centerInput.value };
  }

  if (laterInput.value) {
    const firstLater = getFirstTimezoneForColumn("later");
    if (firstLater) {
      return { timezone: firstLater, value: laterInput.value };
    }
  }

  if (earlierInput.value) {
    const firstEarlier = getFirstTimezoneForColumn("earlier");
    if (firstEarlier) {
      return { timezone: firstEarlier, value: earlierInput.value };
    }
  }

  return null;
}

function getFirstTimezoneForColumn(columnType) {
  const zones = [...appState.selected.keys()].filter((timezone) => timezone !== appState.myTimezone);

  const myOffset = getOffsetMinutes(appState.myTimezone);
  const matching = zones.filter((timezone) => {
    const offset = getOffsetMinutes(timezone);
    if (columnType === "later") {
      return offset > myOffset;
    }
    if (columnType === "earlier") {
      return offset < myOffset;
    }
    return false;
  });

  if (!matching.length) {
    return null;
  }

  matching.sort((a, b) => getOffsetMinutes(a) - getOffsetMinutes(b));
  return matching[0];
}

function getDatePartsInZone(timezone, date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const values = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day)
  };
}

