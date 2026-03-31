const locationOutput = document.getElementById("locationOutput");
const locateBtn = document.getElementById("locateBtn");
const commentForm = document.getElementById("commentForm");
const commentInput = document.getElementById("commentInput");
const localList = document.getElementById("localList");
const indexedList = document.getElementById("indexedList");
const saveIndexedBtn = document.getElementById("saveIndexedBtn");

const LOCAL_STORAGE_KEY = "geoCommentsLocal";
let currentLocation = null;
let dbInstance = null;

function formatItem(item) {
  return `Комментарий: "${item.comment}", Широта: ${item.latitude}, Долгота: ${item.longitude}, Время: ${item.createdAt}`;
}

function getLocalItems() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.error("Ошибка чтения LocalStorage:", error);
    return [];
  }
}

function renderLocalList() {
  const items = getLocalItems();
  localList.innerHTML = "";

  if (items.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Нет сохраненных записей в LocalStorage.";
    localList.appendChild(li);
    return;
  }

  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = formatItem(item);
    localList.appendChild(li);
  });
}

function saveToLocalStorage(comment) {
  const items = getLocalItems();
  items.push({
    comment,
    latitude: currentLocation.latitude,
    longitude: currentLocation.longitude,
    createdAt: new Date().toLocaleString("ru-RU"),
  });
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  renderLocalList();
}

function ensureLocation() {
  if (!currentLocation) {
    alert("Сначала определите местоположение.");
    return false;
  }
  return true;
}

locateBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    locationOutput.textContent = "Геолокация не поддерживается этим браузером.";
    return;
  }

  locationOutput.textContent = "Определение местоположения...";
  navigator.geolocation.getCurrentPosition(
    (position) => {
      currentLocation = {
        latitude: position.coords.latitude.toFixed(6),
        longitude: position.coords.longitude.toFixed(6),
      };
      locationOutput.textContent = `Широта: ${currentLocation.latitude}, Долгота: ${currentLocation.longitude}`;
    },
    (error) => {
      locationOutput.textContent = `Ошибка геолокации: ${error.message}`;
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
});

commentForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!ensureLocation()) {
    return;
  }

  const comment = commentInput.value.trim();
  if (!comment) {
    alert("Введите комментарий.");
    return;
  }

  saveToLocalStorage(comment);
  commentInput.value = "";
});

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("GeoCommentsDB", 1);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("comments")) {
        db.createObjectStore("comments", { keyPath: "id", autoIncrement: true });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function addIndexedItem(item) {
  return new Promise((resolve, reject) => {
    const tx = dbInstance.transaction("comments", "readwrite");
    const store = tx.objectStore("comments");
    store.add(item);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function getAllIndexedItems() {
  return new Promise((resolve, reject) => {
    const tx = dbInstance.transaction("comments", "readonly");
    const store = tx.objectStore("comments");
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function renderIndexedList() {
  indexedList.innerHTML = "";
  const items = await getAllIndexedItems();

  if (items.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Нет сохраненных записей в IndexedDB.";
    indexedList.appendChild(li);
    return;
  }

  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = formatItem(item);
    indexedList.appendChild(li);
  });
}

saveIndexedBtn.addEventListener("click", async () => {
  if (!ensureLocation()) {
    return;
  }

  const comment = commentInput.value.trim();
  if (!comment) {
    alert("Введите комментарий перед сохранением в IndexedDB.");
    return;
  }

  try {
    await addIndexedItem({
      comment,
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
      createdAt: new Date().toLocaleString("ru-RU"),
    });
    await renderIndexedList();
    commentInput.value = "";
  } catch (error) {
    alert(`Ошибка сохранения в IndexedDB: ${error.message}`);
  }
});

async function init() {
  renderLocalList();

  try {
    dbInstance = await openDatabase();
    await renderIndexedList();
  } catch (error) {
    locationOutput.textContent = `Не удалось открыть IndexedDB: ${error.message}`;
  }
}

init();
