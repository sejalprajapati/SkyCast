const API_KEY = "25584ea7dc76493697b154741250610";
let weatherData = null;
let airQualityData = null;
let isCelsius = true;
let weatherChart = null;
let weatherMap = null;
let mapMarker = null;
const $ = id => document.getElementById(id);
const weatherConditions = {
    0: ["☀️", "Clear Sky"],
    1: ["🌤️", "Mainly Clear"],
    2: ["⛅", "Partly Cloudy"],
    3: ["☁️", "Overcast"],
    45: ["🌫️", "Fog"],
    48: ["🌫️", "Rime Fog"],
    51: ["🌦️", "Light Drizzle"],
    53: ["🌦️", "Moderate Drizzle"],
    55: ["🌧️", "Dense Drizzle"],
    56: ["🌧️", "Freezing Drizzle"],
    57: ["🌧️", "Heavy Freezing Drizzle"],
    61: ["🌧️", "Light Rain"],
    63: ["🌧️", "Moderate Rain"],
    65: ["🌧️", "Heavy Rain"],
    66: ["🌨️", "Freezing Rain"],
    67: ["🌨️", "Heavy Freezing Rain"],
    71: ["🌨️", "Light Snow"],
    73: ["❄️", "Moderate Snow"],
    75: ["❄️", "Heavy Snow"],
    77: ["❄️", "Snow Grains"],
    80: ["🌦️", "Light Rain Showers"],
    81: ["🌧️", "Moderate Rain Showers"],
    82: ["⛈️", "Heavy Rain Showers"],
    85: ["🌨️", "Snow Showers"],
    86: ["❄️", "Heavy Snow Showers"],
    95: ["⛈️", "Thunderstorm"],
    96: ["⛈️", "Thunderstorm with Hail"],
    99: ["⛈️", "Heavy Thunderstorm"]
};
function getCondition(code) {
    return weatherConditions[code] || ["🌡️", "Unknown"];
}
function temperature(value) {

    const temp = isCelsius
        ? value
        : (value * 9 / 5) + 32;

    return `${Math.round(temp)}°${isCelsius ? "C" : "F"}`;
}
async function searchCity(city) {

    city = city.trim();

    if (!city) {
        $("message").textContent =
            "Please enter a city name.";
        return;
    }

    $("message").textContent = "Searching city...";

    try {

        const url =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("City search failed.");
        }

        const result = await response.json();

        if (!result.results || result.results.length === 0) {
            throw new Error("City not found. Try another city.");
        }

        const location = result.results[0];

        await getWeather(
            location.latitude,
            location.longitude,
            location.name,
            location.country,
            location.admin1 || ""
        );

    } catch (error) {

        $("message").textContent = error.message;

    }
}
async function getWeather(lat, lon, city, country, region = "") {

    $("message").textContent = "Loading weather...";
    $("weatherContent").classList.add("hidden");

    try {

        const weatherURL =
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,surface_pressure,visibility,uv_index` +
            `&hourly=temperature_2m,precipitation_probability` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max` +
            `&forecast_days=7&timezone=auto`;

        const airURL =
            `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi&timezone=auto`;

        const [weatherResponse, airResponse] = await Promise.all([
            fetch(weatherURL),
            fetch(airURL)
        ]);

        if (!weatherResponse.ok) {
            throw new Error("Unable to fetch weather data.");
        }

        weatherData = await weatherResponse.json();

        airQualityData = airResponse.ok
            ? await airResponse.json()
            : null;

        weatherData.location = {
            name: city,
            country: country,
            region: region,
            lat: lat,
            lon: lon
        };

        displayWeather();
        displayForecast();
        displayChart();
        displayAdvice();
        displayAlerts();
        updateMap();

        saveHistory(city);

        $("weatherContent").classList.remove("hidden");
        $("message").textContent = "";

    } catch (error) {

        $("message").textContent = error.message;

    }
}
$("searchBtn").addEventListener("click", () => {

    searchCity($("cityInput").value);

});


$("cityInput").addEventListener("keydown", event => {

    if (event.key === "Enter") {
        searchCity($("cityInput").value);
    }

});
function displayWeather() {

    const current = weatherData.current;
    const daily = weatherData.daily;
    const location = weatherData.location;

    const condition = getCondition(current.weather_code);

    $("cityName").textContent = location.name;

    $("country").textContent =
        `${location.region ? location.region + ", " : ""}${location.country}`;

    $("localTime").textContent =
        "Local time: " + current.time.replace("T", " ");

    $("temperature").textContent =
        temperature(current.temperature_2m);

    $("condition").textContent = condition[1];

    $("mainEmoji").textContent = condition[0];

    $("feelsLike").textContent =
        "Feels like " + temperature(current.apparent_temperature);

    $("humidity").textContent =
        current.relative_humidity_2m + "%";

    $("wind").textContent =
        isCelsius
            ? current.wind_speed_10m + " km/h"
            : (current.wind_speed_10m / 1.609).toFixed(1) + " mph";

    $("pressure").textContent =
        current.surface_pressure + " hPa";

    $("uv").textContent =
        current.uv_index;

    $("visibility").textContent =
        (current.visibility / 1000).toFixed(1) + " km";

    $("sunrise").textContent =
        formatTime(daily.sunrise[0]);

    $("sunset").textContent =
        formatTime(daily.sunset[0]);

    $("rainChance").textContent =
        daily.precipitation_probability_max[0] + "%";

    displayAirQuality();

}
function formatTime(value) {

    return new Date(value).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });

}
function displayAirQuality() {

    const aqi = airQualityData?.current?.us_aqi;

    if (aqi === undefined || aqi === null) {

        $("aqi").textContent = "Unavailable";
        return;

    }

    let label;

    if (aqi <= 50) {
        label = "Good";
    } else if (aqi <= 100) {
        label = "Moderate";
    } else if (aqi <= 150) {
        label = "Sensitive";
    } else if (aqi <= 200) {
        label = "Unhealthy";
    } else if (aqi <= 300) {
        label = "Very Unhealthy";
    } else {
        label = "Hazardous";
    }

    $("aqi").textContent = `${aqi} - ${label}`;

}
function displayForecast() {

    const forecastDiv = $("forecast");

    forecastDiv.innerHTML = "";

    const daily = weatherData.daily;

    // Display all seven days
    for (let i = 0; i < 7; i++) {

        const date = new Date(
            daily.time[i] + "T12:00:00"
        );

        const dayName = i === 0
            ? "Today"
            : date.toLocaleDateString("en-US", {
                weekday: "long"
            });

        const fullDate = date.toLocaleDateString("en-US", {
            day: "numeric",
            month: "short"
        });

        const maxTemp = temperature(
            daily.temperature_2m_max[i]
        );

        const minTemp = temperature(
            daily.temperature_2m_min[i]
        );

        const rain =
            daily.precipitation_probability_max[i] ?? 0;

        const condition = getCondition(
            daily.weather_code[i]
        );

        const card = document.createElement("div");

        card.className = "forecast-card";

        const heading = document.createElement("h3");
        heading.textContent = dayName;

        const dateText = document.createElement("p");
        dateText.textContent = fullDate;

        const icon = document.createElement("div");
        icon.className = "weather-emoji";
        icon.textContent = condition[0];

        const conditionText = document.createElement("p");
        conditionText.textContent = condition[1];

        const temperatureText = document.createElement("h3");
        temperatureText.className = "temperature-range";
        temperatureText.textContent =
            `${maxTemp} / ${minTemp}`;

        const rainText = document.createElement("p");
        rainText.textContent = `🌧 Rain: ${rain}%`;

        card.append(
            heading,
            dateText,
            icon,
            conditionText,
            temperatureText,
            rainText
        );
        forecastDiv.appendChild(card);
    }
}

function displayChart() {

    const hourly = weatherData.hourly;

    const now = new Date(weatherData.current.time);

    const startIndex = hourly.time.findIndex(time => {
        return new Date(time).getTime() >= now.getTime();
    });

    if (startIndex === -1) return;

    const hours = hourly.time.slice(
        startIndex,
        startIndex + 24
    );

    const temperatures = hourly.temperature_2m.slice(
        startIndex,
        startIndex + 24
    );
    const labels = hours.map(time => {

        return new Date(time).toLocaleTimeString("en-US", {
            hour: "numeric",
            hour12: true
        });

    });

    const convertedTemperatures = temperatures.map(temp => {

        return isCelsius
            ? Math.round(temp)
            : Math.round((temp * 9 / 5) + 32);

    });

    const ctx = $("weatherChart").getContext("2d");

    if (weatherChart) {
        weatherChart.destroy();
    }

    const textColor = getComputedStyle(document.body)
        .getPropertyValue("--text").trim();

    const mutedColor = getComputedStyle(document.body)
        .getPropertyValue("--muted").trim();

    weatherChart = new Chart(ctx, {

        type: "line",

        data: {

            labels: labels,

            datasets: [{

                label: isCelsius
                    ? "Temperature °C"
                    : "Temperature °F",

                data: convertedTemperatures,

                borderColor: "#27c5d8",

                backgroundColor: "rgba(39,197,216,0.15)",

                borderWidth: 3,

                tension: 0.4,

                fill: true,

                pointRadius: 4,

                pointBackgroundColor: "#27c5d8"

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {

                legend: {
                    labels: {
                        color: textColor
                    }
                }

            },

            scales: {

                x: {
                    ticks: {
                        color: mutedColor,
                        maxTicksLimit: 12
                    },
                    grid: {
                        display: false
                    }
                },

                y: {
                    ticks: {
                        color: mutedColor
                    }
                }

            }

        }

    });

}

function displayAdvice() {

    const current = weatherData.current;

    const daily = weatherData.daily;

    let title = "Enjoy Your Day!";

    let advice =
        "Have a wonderful day and enjoy the weather.";

    if (current.temperature_2m >= 35) {

        title = "🔥 High Temperature Alert";

        advice =
            "It is very hot. Drink plenty of water, wear light clothes and avoid direct sunlight.";

    }

    else if (current.temperature_2m <= 10) {

        title = "❄️ Cold Weather";

        advice =
            "The temperature is low. Wear warm clothes and stay comfortable.";

    }

    else if (daily.precipitation_probability_max[0] >= 60) {

        title = "🌧 Rain Expected";

        advice =
            "Rain is likely today. Carry an umbrella or raincoat when going outside.";

    }

    else if (current.wind_speed_10m >= 30) {

        title = "💨 Windy Weather";

        advice =
            "Strong winds are present. Be careful around trees and loose objects.";

    }

    else if (current.uv_index >= 6) {

        title = "☀️ High UV Alert";

        advice =
            "UV levels are high. Use sunscreen, sunglasses and protective clothing.";

    }

    $("adviceTitle").textContent = title;

    $("advice").textContent = advice;

}

function displayAlerts() {

    const alertDiv = $("alerts");

    alertDiv.innerHTML = `
        <div class="alert-item">
            <h3>⚠️ Weather Alert Information</h3>
            <p>
                Official weather warnings are not currently
                integrated into SkyCast.
            </p>
            <p>
                Please check the India Meteorological
                Department (IMD) for official weather alerts.
            </p>
            <a href="https://mausam.imd.gov.in/"
               target="_blank"
               rel="noopener noreferrer">
               Visit IMD Official Website
            </a>
        </div>
    `;

}
function updateMap() {

    const lat = weatherData.location.lat;

    const lon = weatherData.location.lon;

    if (!weatherMap) {

        weatherMap = L.map("map").setView(
            [lat, lon],
            10
        );

        L.tileLayer(
            "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                attribution: "&copy; OpenStreetMap contributors"
            }
        ).addTo(weatherMap);

        mapMarker = L.marker([lat, lon]).addTo(weatherMap);

    } else {

        weatherMap.setView([lat, lon], 10);

        mapMarker.setLatLng([lat, lon]);

    }

    mapMarker.bindPopup(
        `<b>${weatherData.location.name}</b>`
    ).openPopup();

    setTimeout(() => {
        weatherMap.invalidateSize();
    }, 200);

}
$("locationBtn").addEventListener("click", () => {

    if (!navigator.geolocation) {
        $("message").textContent =
            "Geolocation is not supported by your browser.";
        return;
    }

    $("message").textContent = "Detecting your location...";

    navigator.geolocation.getCurrentPosition(

        position => {

            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            getWeather(
                lat,
                lon,
                "My Location",
                "Current Location"
            );

        },

        error => {

            if (error.code === 1) {
                $("message").textContent =
                    "Please allow location permission in your browser.";
            } else {
                $("message").textContent =
                    "Unable to detect your location. Try again.";
            }

        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
        }

    );

});
$("voiceBtn").addEventListener("click", () => {

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {

        $("message").textContent =
            "Voice search is not supported in this browser.";

        return;

    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";

    recognition.interimResults = false;

    recognition.start();

    $("message").textContent = "🎤 Listening...";

    recognition.onresult = event => {

        const city = event.results[0][0].transcript;

        $("cityInput").value = city;

        searchCity(city);

    };

    recognition.onerror = () => {

        $("message").textContent =
            "Could not recognize your voice. Try again.";

    };

});
$("unitBtn").addEventListener("click", () => {

    isCelsius = !isCelsius;

    if (weatherData) {

        displayWeather();

        displayForecast();

        displayChart();

    }

});
$("themeBtn").addEventListener("click", () => {

    document.body.classList.toggle("light");

    const lightMode =
        document.body.classList.contains("light");

    $("themeBtn").textContent =
        lightMode ? "☀️ Theme" : "🌙 Theme";

    localStorage.setItem(
        "skycastTheme",
        lightMode ? "light" : "dark"
    );

    if (weatherData) {
        displayChart();
    }

});
if (localStorage.getItem("skycastTheme") === "light") {

    document.body.classList.add("light");

    $("themeBtn").textContent = "☀️ Theme";

}
function saveHistory(city) {

    let history =
        JSON.parse(localStorage.getItem("skycastHistory")) || [];

    history = history.filter(
        item => item.toLowerCase() !== city.toLowerCase()
    );

    history.unshift(city);

    history = history.slice(0, 8);

    localStorage.setItem(
        "skycastHistory",
        JSON.stringify(history)
    );

    displayHistory();
}
function displayHistory() {

    const history =
        JSON.parse(localStorage.getItem("skycastHistory")) || [];

    const container = $("history");

    container.innerHTML = "";

    history.forEach(city => {

        const button = document.createElement("button");

        button.className = "city-chip";

        button.textContent = city;

        button.addEventListener("click", () => {
            searchCity(city);
        });

        container.appendChild(button);

    });

}
$("clearHistoryBtn").addEventListener("click", () => {

    localStorage.removeItem("skycastHistory");

    displayHistory();
});

function displayFavorites() {

    const favorites =
        JSON.parse(localStorage.getItem("skycastFavorites")) || [];

    const container = $("favorites");

    container.innerHTML = "";

    favorites.forEach(city => {

        const button = document.createElement("button");

        button.className = "city-chip";

        button.textContent = "⭐ " + city;

        button.addEventListener("click", () => {
            searchCity(city);
        });

        container.appendChild(button);

    });

}
$("addFavoriteBtn").addEventListener("click", () => {

    const city = $("favoriteInput").value.trim();

    if (!city) {
        return;
    }

    let favorites =
        JSON.parse(localStorage.getItem("skycastFavorites")) || [];

    if (!favorites.some(
        item => item.toLowerCase() === city.toLowerCase()
    )) {

        favorites.push(city);
        localStorage.setItem(
            "skycastFavorites",
            JSON.stringify(favorites)
        );

    }

    $("favoriteInput").value = "";

    displayFavorites();
});
$("favoriteInput").addEventListener("keydown", event => {

    if (event.key === "Enter") {
        $("addFavoriteBtn").click();
    }

});
displayHistory();
displayFavorites();

// Default city
searchCity("Lucknow");
