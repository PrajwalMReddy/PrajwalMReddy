/**
 * Weather service: current conditions and forecast for the dashboard, with place-name lookup
 * (geocoding) and an in-memory cache. Settings come from dashboard_settings.
 */

const { getDashboardSettings } = require('./settings');

// Cache configuration
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

const memoryCache = {
    weather: { data: null, timestamp: 0 },
};

function clearCache() {
    memoryCache.weather = { data: null, timestamp: 0 };
    weatherLocationCache.clear();
    geocodeCache.clear();
}

function getWeatherConditionFromWmo(code) {
    const table = {
        0: { text: 'Clear sky', icon: 'clear' },
        1: { text: 'Mainly clear', icon: 'partly-cloudy' },
        2: { text: 'Partly cloudy', icon: 'partly-cloudy' },
        3: { text: 'Overcast', icon: 'cloudy' },
        45: { text: 'Foggy', icon: 'fog' },
        48: { text: 'Depositing rime fog', icon: 'fog' },
        51: { text: 'Light drizzle', icon: 'rain' },
        53: { text: 'Moderate drizzle', icon: 'rain' },
        55: { text: 'Dense drizzle', icon: 'rain' },
        56: { text: 'Light freezing drizzle', icon: 'sleet' },
        57: { text: 'Dense freezing drizzle', icon: 'sleet' },
        61: { text: 'Slight rain', icon: 'rain' },
        63: { text: 'Moderate rain', icon: 'rain' },
        65: { text: 'Heavy rain', icon: 'heavy-rain' },
        66: { text: 'Light freezing rain', icon: 'sleet' },
        67: { text: 'Heavy freezing rain', icon: 'sleet' },
        71: { text: 'Slight snowfall', icon: 'snow' },
        73: { text: 'Moderate snowfall', icon: 'snow' },
        75: { text: 'Heavy snowfall', icon: 'snow' },
        77: { text: 'Snow grains', icon: 'snow' },
        80: { text: 'Slight rain showers', icon: 'rain' },
        81: { text: 'Moderate rain showers', icon: 'rain' },
        82: { text: 'Violent rain showers', icon: 'heavy-rain' },
        85: { text: 'Slight snow showers', icon: 'snow' },
        86: { text: 'Heavy snow showers', icon: 'snow' },
        95: { text: 'Thunderstorm', icon: 'thunderstorm' },
        96: { text: 'Thunderstorm with hail', icon: 'thunderstorm' },
        99: { text: 'Heavy thunderstorm', icon: 'thunderstorm' },
    };
    return table[code] || { text: 'Partly cloudy', icon: 'partly-cloudy' };
}

function generateDayPlanRecommendations({ highF, lowF, chanceOfRain, rainAmount, uvIndex, windSpeedMph, hourlyNext12 }) {
    // 1. Umbrella & Rain Planning
    let umbrellaNeeded = false;
    let umbrellaStatus = 'No Umbrella Needed';
    let umbrellaAdvice = 'Dry conditions expected today. No umbrella needed.';

    if (chanceOfRain >= 60 || (rainAmount && rainAmount >= 0.05)) {
        umbrellaNeeded = true;
        umbrellaStatus = 'Bring an Umbrella';
        umbrellaAdvice = `High chance of rain (${chanceOfRain}%). Keep an umbrella with you throughout the day.`;
    } else if (chanceOfRain >= 25) {
        umbrellaNeeded = true;
        umbrellaStatus = 'Umbrella Recommended';
        umbrellaAdvice = `Scattered showers possible (${chanceOfRain}% chance). Packing a compact umbrella is recommended.`;
    }

    // Peak rain timing from next 12 hours
    let peakRainHour = null;
    let peakRainTime = null;
    let maxHourRain = 0;
    if (Array.isArray(hourlyNext12)) {
        for (const h of hourlyNext12) {
            if (h.rainChance > maxHourRain) {
                maxHourRain = h.rainChance;
                peakRainHour = h.timeLabel;
                peakRainTime = h.time || null;
            }
        }
    }
    // Language-neutral description of the rain timing for localized clients
    const rainTiming = peakRainHour && maxHourRain >= 25
        ? { kind: 'peak', time: peakRainTime, chance: maxHourRain }
        : (chanceOfRain >= 25 ? { kind: 'possible', chance: chanceOfRain } : { kind: 'dry' });
    const rainTimingAdvice = peakRainHour && maxHourRain >= 25
        ? `Peak rain chance around ${peakRainHour} (${maxHourRain}%).`
        : (chanceOfRain >= 25 ? `Rain possible today (${chanceOfRain}%).` : 'Dry conditions expected.');

    // 2. Outfit / Layering Planning
    let outfitKey = 'comfortableLayers';
    let outfitType = 'Comfortable Layers';
    let outfitAdvice = 'Comfortable layers recommended.';
    if (highF <= 32) {
        outfitKey = 'heavyWinterCoat';
        outfitType = 'Heavy Winter Coat';
        outfitAdvice = 'Freezing temperatures — heavy winter coat, scarf, gloves, and warm boots essential.';
    } else if (highF <= 48) {
        outfitKey = 'winterJacket';
        outfitType = 'Winter Jacket';
        outfitAdvice = 'Cold day — winter jacket, sweater, and warm layers recommended.';
    } else if (highF <= 62) {
        outfitKey = 'lightJacket';
        outfitType = 'Light Jacket / Sweater';
        outfitAdvice = 'Crisp and cool — a light jacket or sweater will keep you comfortable.';
    } else if (highF <= 74) {
        outfitKey = 'lightLayers';
        outfitType = 'Light Layers / Long Sleeves';
        outfitAdvice = 'Mild and pleasant — comfortable light layers or long sleeves recommended.';
    } else if (highF <= 85) {
        outfitKey = 'lightClothing';
        outfitType = 'T-Shirt / Light Clothing';
        outfitAdvice = 'Warm day — breathable light clothing and stay hydrated.';
    } else {
        outfitKey = 'summerClothing';
        outfitType = 'Summer Heat Clothing';
        outfitAdvice = 'Hot temperatures — lightweight breathable fabrics, sunglasses, and plenty of water.';
    }

    // 3. UV & Sun Protection
    let uvAdvice = 'Low UV exposure today.';
    if (uvIndex >= 8) {
        uvAdvice = `Very high UV (${uvIndex}) — apply SPF 30+ sunscreen, wear sunglasses and protective headwear.`;
    } else if (uvIndex >= 6) {
        uvAdvice = `High UV (${uvIndex}) — sun protection recommended between 10 AM and 4 PM.`;
    } else if (uvIndex >= 3) {
        uvAdvice = `Moderate UV (${uvIndex}) — consider sunscreen if outdoors for extended periods.`;
    }

    // 4. Wind
    let windAdvice = 'Gentle breeze.';
    if (windSpeedMph >= 25) {
        windAdvice = `Brisk winds (${windSpeedMph} mph) — secure loose gear and dress warmly against wind chill.`;
    } else if (windSpeedMph >= 15) {
        windAdvice = `Moderate breeze (${windSpeedMph} mph).`;
    }

    // Overall summary sentence
    const summary = `${outfitType} recommended. ${rainTimingAdvice}`;

    return {
        umbrellaNeeded,
        umbrellaStatus,
        umbrellaAdvice,
        rainTimingAdvice,
        rainTiming,
        outfitKey,
        outfitType,
        outfitAdvice,
        uvAdvice,
        windAdvice,
        summary,
    };
}

const weatherLocationCache = new Map();
const geocodeCache = new Map();

async function resolveGeocoding(rawQuery) {
    if (!rawQuery || typeof rawQuery !== 'string') return null;
    const cleanQuery = rawQuery.trim();
    if (!cleanQuery) return null;

    const cacheKey = cleanQuery.toLowerCase();
    if (geocodeCache.has(cacheKey)) {
        return geocodeCache.get(cacheKey);
    }

    const parts = cleanQuery.split(',').map((s) => s.trim()).filter(Boolean);
    const primaryName = parts[0];
    const qualifier = parts.length > 1 ? parts.slice(1).join(' ').toLowerCase() : '';

    try {
        let results = [];
        // First try searching with the full query
        const exactUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanQuery)}&count=10&language=en&format=json`;
        const exactRes = await fetch(exactUrl);
        if (exactRes.ok) {
            const data = await exactRes.json();
            if (Array.isArray(data.results) && data.results.length > 0) {
                results = data.results;
            }
        }

        // If no results and query had commas (e.g. "London, UK", "New York, NY"), query primary name
        if (results.length === 0 && primaryName && primaryName !== cleanQuery) {
            const primaryUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(primaryName)}&count=10&language=en&format=json`;
            const primaryRes = await fetch(primaryUrl);
            if (primaryRes.ok) {
                const data = await primaryRes.json();
                if (Array.isArray(data.results) && data.results.length > 0) {
                    results = data.results;
                }
            }
        }

        if (results.length === 0) return null;

        let matched = results[0];
        if (qualifier && results.length > 1) {
            const found = results.find((item) => {
                const countryCode = (item.country_code || '').toLowerCase();
                const country = (item.country || '').toLowerCase();
                const admin1 = (item.admin1 || '').toLowerCase();
                const isUk = (qualifier === 'uk' || qualifier === 'united kingdom') && (countryCode === 'gb' || country.includes('kingdom'));
                const stateMatch = admin1.includes(qualifier) || country.includes(qualifier) || countryCode === qualifier;
                return isUk || stateMatch;
            });
            if (found) matched = found;
        }

        const out = {
            latitude: matched.latitude,
            longitude: matched.longitude,
            name: `${matched.name}${matched.admin1 ? `, ${matched.admin1}` : ''}${matched.country ? ` (${matched.country_code || matched.country})` : ''}`,
            country: matched.country,
            countryCode: matched.country_code,
        };

        geocodeCache.set(cacheKey, out);
        return out;
    } catch (err) {
        console.warn('Geocoding resolution error:', err.message);
        return null;
    }
}

/**
 * 6. Aggregate Weather (Open-Meteo, OpenWeatherMap or WeatherAPI, cached ~30 min)
 */
async function fetchWeatherContext(options = {}) {
    const { location: customLocation, lat: customLat, lon: customLon, forceFresh = false } = options;
    const now = Date.now();
    const settings = await getDashboardSettings(forceFresh);
    const weatherConfig = settings.weather || {};
    const location = (customLocation || weatherConfig.defaultLocation || '').trim();
    const configLat = weatherConfig.latitude !== undefined && weatherConfig.latitude !== null && weatherConfig.latitude !== '' ? Number(weatherConfig.latitude) : undefined;
    const configLon = weatherConfig.longitude !== undefined && weatherConfig.longitude !== null && weatherConfig.longitude !== '' ? Number(weatherConfig.longitude) : undefined;
    
    // When a custom location string is passed, do NOT use config coordinates
    const effectiveLat = customLat !== undefined ? customLat : (customLocation ? undefined : configLat);
    const effectiveLon = customLon !== undefined ? customLon : (customLocation ? undefined : configLon);

    // If weather is disabled in settings, or no location or coordinates are configured, do not fetch or default to any city
    if (weatherConfig.enabled === false || (!location && effectiveLat === undefined && effectiveLon === undefined)) {
        return {
            configured: false,
            cached: false,
            weather: null,
            message: 'No weather location configured.',
            updatedAt: new Date().toISOString(),
        };
    }

    const cacheKey = customLat !== undefined && customLon !== undefined
        ? `geo_${Number(customLat).toFixed(2)}_${Number(customLon).toFixed(2)}`
        : `loc_${location.toLowerCase().trim()}`;

    if (!forceFresh) {
        const cachedEntry = weatherLocationCache.get(cacheKey);
        if (cachedEntry && (now - cachedEntry.timestamp) < (30 * 60 * 1000)) {
            return { ...cachedEntry.data, cached: true };
        }
        if (!customLocation && customLat === undefined && memoryCache.weather.data && (now - memoryCache.weather.timestamp) < CACHE_TTL_MS) {
            return { ...memoryCache.weather.data, cached: true };
        }
    }

    const apiKey = process.env.WEATHER_API_KEY;

    try {
        let weatherData = null;

        // 1. Try WeatherAPI.com if API key is provided
        if (apiKey) {
            try {
                const weatherApiUrl = `https://api.weatherapi.com/v1/forecast.json?key=${apiKey}&q=${encodeURIComponent(location)}&days=1&aqi=no&alerts=yes`;
                const wRes = await fetch(weatherApiUrl);
                if (wRes.ok) {
                    const data = await wRes.json();
                    const current = data.current || {};
                    const forecastDay = (data.forecast && data.forecast.forecastday && data.forecast.forecastday[0]) || {};
                    const day = forecastDay.day || {};

                    const highF = Math.round(day.maxtemp_f || current.temp_f);
                    const lowF = Math.round(day.mintemp_f || current.temp_f);
                    const chanceOfRain = day.daily_chance_of_rain || 0;
                    const uvIndex = current.uv || day.uv || 0;
                    const windSpeedMph = Math.round(current.wind_mph || 0);

                    const recommendations = generateDayPlanRecommendations({
                        highF,
                        lowF,
                        chanceOfRain,
                        rainAmount: day.totalprecip_in || 0,
                        uvIndex,
                        windSpeedMph,
                        hourlyNext12: [],
                    });

                    weatherData = {
                        location: `${data.location.name}, ${data.location.region || data.location.country}`,
                        temperatureC: Math.round(current.temp_c),
                        temperatureF: Math.round(current.temp_f),
                        condition: current.condition ? current.condition.text : 'Clear',
                        conditionIcon: 'partly-cloudy',
                        feelsLikeC: Math.round(current.feelslike_c),
                        feelsLikeF: Math.round(current.feelslike_f),
                        humidity: current.humidity,
                        highC: Math.round(day.maxtemp_c || current.temp_c),
                        highF,
                        lowC: Math.round(day.mintemp_c || current.temp_c),
                        lowF,
                        chanceOfRain,
                        precipitationSum: day.totalprecip_in || 0,
                        windSpeedMph,
                        windSpeedKmh: Math.round((current.wind_kph || current.wind_mph * 1.609) || 0),
                        uvIndex,
                        sunrise: forecastDay.astro ? forecastDay.astro.sunrise : null,
                        sunset: forecastDay.astro ? forecastDay.astro.sunset : null,
                        hourly: [],
                        recommendations,
                        alerts: (data.alerts && data.alerts.alert) ? data.alerts.alert.map((a) => a.headline) : [],
                    };
                }
            } catch (wApiErr) {
                console.warn('WeatherAPI error, falling back to Open-Meteo:', wApiErr.message);
            }
        }

        // 2. Open-Meteo (No API key needed, high reliability, full hourly + precipitation metrics)
        if (!weatherData) {
            let latitude = effectiveLat;
            let longitude = effectiveLon;
            let resolvedLocationName = location;

            if (latitude === undefined || longitude === undefined) {
                const resolved = await resolveGeocoding(location);
                if (resolved) {
                    latitude = resolved.latitude;
                    longitude = resolved.longitude;
                    resolvedLocationName = resolved.name;
                } else {
                    return {
                        configured: false,
                        cached: false,
                        weather: null,
                        message: `Unable to resolve weather coordinates for location: "${location}".`,
                        updatedAt: new Date().toISOString(),
                    };
                }
            }

            const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,uv_index_max,sunrise,sunset&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto`;
            const omRes = await fetch(forecastUrl);

            if (omRes.ok) {
                const omData = await omRes.json();
                const cur = omData.current || {};
                const daily = omData.daily || {};
                const hourly = omData.hourly || {};

                const conditionInfo = getWeatherConditionFromWmo(cur.weather_code);
                const tempF = Math.round(cur.temperature_2m);
                const tempC = Math.round(((tempF - 32) * 5) / 9);
                const feelsLikeF = Math.round(cur.apparent_temperature);
                const feelsLikeC = Math.round(((feelsLikeF - 32) * 5) / 9);

                const highF = Math.round(daily.temperature_2m_max && daily.temperature_2m_max[0] !== undefined ? daily.temperature_2m_max[0] : tempF);
                const highC = Math.round(((highF - 32) * 5) / 9);
                const lowF = Math.round(daily.temperature_2m_min && daily.temperature_2m_min[0] !== undefined ? daily.temperature_2m_min[0] : tempF);
                const lowC = Math.round(((lowF - 32) * 5) / 9);

                const chanceOfRain = daily.precipitation_probability_max && daily.precipitation_probability_max[0] !== undefined
                    ? daily.precipitation_probability_max[0]
                    : (cur.precipitation > 0 ? 80 : 0);

                const precipitationSum = daily.precipitation_sum && daily.precipitation_sum[0] !== undefined
                    ? Math.round(daily.precipitation_sum[0] * 100) / 100
                    : (cur.precipitation || 0);

                const windSpeedMph = Math.round(cur.wind_speed_10m || 0);
                const windSpeedKmh = Math.round(windSpeedMph * 1.609);
                const uvIndex = daily.uv_index_max && daily.uv_index_max[0] !== undefined ? daily.uv_index_max[0] : 0;

                // Format sunrise / sunset (use local time components directly)
                let sunriseFormatted = null;
                let sunsetFormatted = null;
                if (daily.sunrise && daily.sunrise[0]) {
                    const parts = String(daily.sunrise[0]).split('T');
                    if (parts[1]) {
                        const [hStr, mStr] = parts[1].split(':');
                        const h = parseInt(hStr, 10);
                        const h12 = h % 12 || 12;
                        const ampm = h < 12 ? 'AM' : 'PM';
                        sunriseFormatted = `${h12}:${mStr} ${ampm}`;
                    }
                }
                if (daily.sunset && daily.sunset[0]) {
                    const parts = String(daily.sunset[0]).split('T');
                    if (parts[1]) {
                        const [hStr, mStr] = parts[1].split(':');
                        const h = parseInt(hStr, 10);
                        const h12 = h % 12 || 12;
                        const ampm = h < 12 ? 'AM' : 'PM';
                        sunsetFormatted = `${h12}:${mStr} ${ampm}`;
                    }
                }

                // Process next 16 hours of hourly forecast
                const hourlyFormatted = [];
                if (Array.isArray(hourly.time)) {
                    let currentHourPrefix = (cur.time || '').slice(0, 13);
                    if (!currentHourPrefix) {
                        try {
                            const tz = omData.timezone || 'America/New_York';
                            const parts = new Intl.DateTimeFormat('en-CA', {
                                timeZone: tz,
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                hour12: false,
                            }).formatToParts(new Date());
                            const y = parts.find((p) => p.type === 'year')?.value;
                            const m = parts.find((p) => p.type === 'month')?.value;
                            const d = parts.find((p) => p.type === 'day')?.value;
                            const h = parts.find((p) => p.type === 'hour')?.value;
                            currentHourPrefix = `${y}-${m}-${d}T${h}`;
                        } catch {
                            currentHourPrefix = '';
                        }
                    }

                    let startIndex = currentHourPrefix
                        ? hourly.time.findIndex((t) => t.startsWith(currentHourPrefix))
                        : 0;
                    if (startIndex === -1) {
                        startIndex = 0;
                    }

                    const endIndex = Math.min(hourly.time.length, startIndex + 16);
                    for (let i = startIndex; i < endIndex; i++) {
                        const timeStr = hourly.time[i];
                        const isFirst = i === startIndex;
                        let timeLabel = 'Now';
                        if (!isFirst && timeStr) {
                            const hourPart = parseInt(timeStr.slice(11, 13), 10);
                            if (!isNaN(hourPart)) {
                                const hour12 = hourPart % 12 || 12;
                                const ampm = hourPart < 12 ? 'AM' : 'PM';
                                timeLabel = `${hour12} ${ampm}`;
                            }
                        }
                        const hTempF = isFirst ? tempF : Math.round(hourly.temperature_2m[i]);
                        const hTempC = isFirst ? tempC : Math.round(((hTempF - 32) * 5) / 9);
                        const hRain = Math.round(hourly.precipitation_probability ? hourly.precipitation_probability[i] || 0 : 0);
                        const hWmo = hourly.weather_code ? hourly.weather_code[i] : 0;
                        const hCond = isFirst ? conditionInfo : getWeatherConditionFromWmo(hWmo);

                        // If the model code outputs rain/drizzle but rain probability is negligible (< 20%),
                        // represent it as cloudy to avoid showing rain cloud icons when conditions are dry
                        let conditionIcon = hCond.icon;
                        if ((conditionIcon === 'rain' || conditionIcon === 'heavy-rain') && hRain < 20) {
                            conditionIcon = 'cloudy';
                        }

                        hourlyFormatted.push({
                            time: timeStr,
                            timeLabel,
                            conditionCode: isFirst ? cur.weather_code : hWmo,
                            tempF: hTempF,
                            tempC: hTempC,
                            rainChance: hRain,
                            condition: hCond.text,
                            conditionIcon,
                        });
                    }
                }

                const recommendations = generateDayPlanRecommendations({
                    highF,
                    lowF,
                    chanceOfRain,
                    rainAmount: precipitationSum,
                    uvIndex,
                    windSpeedMph,
                    hourlyNext12: hourlyFormatted.slice(0, 12),
                });

                weatherData = {
                    location: resolvedLocationName,
                    latitude,
                    longitude,
                    temperatureC: tempC,
                    temperatureF: tempF,
                    condition: conditionInfo.text,
                    conditionCode: cur.weather_code,
                    conditionIcon: conditionInfo.icon,
                    feelsLikeC,
                    feelsLikeF,
                    humidity: cur.relative_humidity_2m || 0,
                    highC,
                    highF,
                    lowC,
                    lowF,
                    chanceOfRain,
                    precipitationSum,
                    windSpeedMph,
                    windSpeedKmh,
                    uvIndex,
                    isDay: cur.is_day === 1,
                    sunrise: sunriseFormatted,
                    sunset: sunsetFormatted,
                    sunriseTime: daily.sunrise && daily.sunrise[0] ? String(daily.sunrise[0]) : null,
                    sunsetTime: daily.sunset && daily.sunset[0] ? String(daily.sunset[0]) : null,
                    hourly: hourlyFormatted,
                    recommendations,
                    unit: settings.weather?.defaultUnit || 'F',
                    alerts: chanceOfRain >= 70 ? [`High precipitation probability (${chanceOfRain}%)`] : [],
                };
            }
        }

        const result = {
            configured: Boolean(weatherData),
            cached: false,
            weather: weatherData,
            updatedAt: new Date().toISOString(),
        };

        if (weatherData) {
            weatherLocationCache.set(cacheKey, { data: result, timestamp: now });
            if (!customLocation && !customLat) {
                memoryCache.weather = { data: result, timestamp: now };
            }
        }

        return result;
    } catch (err) {
        console.warn('Weather API fetch error:', err.message);
        return {
            configured: true,
            error: err.message,
            cached: false,
            weather: null,
        };
    }
}

module.exports = {
    clearCache,
    fetchWeatherContext,
    resolveGeocoding,
};
