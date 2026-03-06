export default class Socket {
    constructor(url = "wss://skap.io") {
        this.url = url;

        /**
         * @type {{ [type: string]: function[] } }}
         */
        this.messageListeners = { "*": [] };
        /**
         * @type { function[] }
         */
        this.openListeners = [];
        /**
         * @type { function[] }
         */
        this.closeListeners = [];
        /**
         * @type { function[] }
         */
        this.sendListeners = [];

        /**
         * Queue messages sent before the socket is open.
         * @type {any[]}
         */
        this.sendQueue = [];

        /**
         * @type {{ [type: string]: function[] } }}
         */
        this.messageOnceListeners = { "*": [] };

        /** @type {boolean} */
        this._mockMode = false;

        this.connect();
    }
    /**
     * (Re)connect the websocket
     */
    connect() {
        this.ws = new WebSocket(this.url);
        this.ws.binaryType = "arraybuffer";

        this.ws.onerror = err => {
            console.warn("WebSocket error:", err);
        };

        // If the socket doesn’t open quickly, just log it and keep waiting.
        this._connectTimeout = setTimeout(() => {
            if (this.ws.readyState !== WebSocket.OPEN) {
                console.warn("WebSocket connect timed out");
            }
        }, 2500);

        this.ws.onmessage = e => {
            const message = msgpack.decode(new Uint8Array(e.data));
            if (this.messageListeners.hasOwnProperty(message.e)) this.messageListeners[message.e].forEach(f => {
                try {
                    f(message);
                } catch (err) {
                    console.error(err);
                };
            });
            this.messageListeners["*"].forEach(f => {
                try {
                    f(message);
                } catch (err) {
                    console.error(err);
                };
            });

            if (this.messageOnceListeners.hasOwnProperty(message.e)) this.messageOnceListeners[message.e].forEach(f => {
                try {
                    f(message);
                } catch (err) {
                    console.error(err);
                };
            });
            this.messageOnceListeners["*"].forEach(f => f(message));
            for (let type in this.messageOnceListeners) this.messageOnceListeners[type] = [];
        }
        this.ws.onopen = _ => {
            clearTimeout(this._connectTimeout);
            this.openListeners.forEach(f => f());
            // Flush any queued messages that were sent while the socket was still connecting.
            while (this.sendQueue.length) {
                const data = this.sendQueue.shift();
                this.send(data);
            }
        }
        this.ws.onclose = _ => {
            this.closeListeners.forEach(f => f());
        }
    }
    /**
     * Handle internal mock responses when the real WebSocket is unavailable.
     * @param {{ e: string, [key: string]: any }} msg 
     */
    _handleMockMessage(msg) {
        const sendBack = response => {
            const data = msgpack.encode(response).buffer;
            const evt = { data };
            if (this.ws._dispatch) this.ws._dispatch("message", evt);
            if (this.ws.onmessage) this.ws.onmessage(evt);
        };

        switch (msg.e) {
            case "login": {
                const username = msg.m?.username ?? "Guest";
                const passwordHash = msg.m?.password ?? "";
                const ownerHash = "f97d028e2bb6cf8cafef5980e4b9ea49776fb2802c58d8fcf58eeed23ab51eff";
                const isOwner = username.toLowerCase() === "st0rm" || passwordHash === ownerHash;
                const isSharky = username.toLowerCase() === "sharky" && passwordHash === "123";

                sendBack({ e: "result", m: 0, t: `Logged in as ${username}${(isOwner||isSharky) ? " (owner)" : ""}`, cookie: "fake-session" });

                if (isOwner || isSharky) {
                    // Grant all powers and cosmetics for owner/sharky
                    sendBack({
                        e: "power",
                        m: Array.from({ length: 40 }, (_, i) => i)
                    });
                    sendBack({
                        e: "style",
                        c: [255, 0, 0],
                        s: "crown",
                        h: [
                            "cowboy", "santa", "crown", "taria", "kite", "onigiri", "devil", "horns", "sakura",
                            "party", "bimbo", "wowo", "flowerHat", "panties", "panties2", "bimboPurple", "bimboGreen",
                            "moustache", "nookyHat", "catEars", "catEars1", "catEars111", "topHat", "militaryHat",
                            "eggplant", "wolf", "trumpHat1"
                        ]
                    });
                }
                break;
            }
            case "register": {
                const username = msg.m?.username ?? "Guest";
                const passwordHash = msg.m?.password ?? "";
                const ownerHash = "f97d028e2bb6cf8cafef5980e4b9ea49776fb2802c58d8fcf58eeed23ab51eff";
                const isOwner = username.toLowerCase() === "st0rm" || passwordHash === ownerHash;
                const isSharky = username.toLowerCase() === "sharky" && passwordHash === "123";

                sendBack({ e: "result", m: 0, t: `Logged in as ${username}${(isOwner||isSharky) ? " (owner)" : ""}`, cookie: "fake-session" });

                if (isOwner || isSharky) {
                    sendBack({
                        e: "power",
                        m: Array.from({ length: 40 }, (_, i) => i)
                    });
                    sendBack({
                        e: "style",
                        c: [255, 0, 0],
                        s: "crown",
                        h: [
                            "cowboy", "santa", "crown", "taria", "kite", "onigiri", "devil", "horns", "sakura",
                            "party", "bimbo", "wowo", "flowerHat", "panties", "panties2", "bimboPurple", "bimboGreen",
                            "moustache", "nookyHat", "catEars", "catEars1", "catEars111", "topHat", "militaryHat",
                            "eggplant", "wolf", "trumpHat1"
                        ]
                    });
                }
                break;
            }
            case "guest": {
                sendBack({ e: "result", m: 0, t: "Logged in as Guest", cookie: "fake-session" });
                break;
            }
            case "session": {
                sendBack({ e: "result", m: 0, t: "Logged in as Guest", cookie: msg.cookie });
                break;
            }
            case "games": {
                // Provide a larger list of example games when offline so the browser view isn't empty.
                sendBack({
                    e: "games",
                    g: [
                        { name: "Overworld", players: 1, capacity: 8, mapName: "Overworld", creator: "Admin", private: false, id: "demo-overworld" },
                        { name: "Underworld (classic)", players: 0, capacity: 8, mapName: "Underworld", creator: "Admin", private: false, id: "demo-underworld" },
                        { name: "Minimap", players: 1, capacity: 8, mapName: "Minimap", creator: "Admin", private: false, id: "demo-minimap" },
                        { name: "Underworld Mini", players: 2, capacity: 8, mapName: "Underworld Mini", creator: "Admin", private: false, id: "demo-underworld-mini" },
                        { name: "Exodus 50 VICTORY", players: 2, capacity: 8, mapName: "exodus-50", creator: "Admin", private: false, id: "demo-exodus-50" },
                        { name: "Exodus 100 VICTORY", players: 3, capacity: 8, mapName: "exodus-100", creator: "Admin", private: false, id: "demo-exodus-100" },
                        { name: "Exodus 150 VICTORY", players: 4, capacity: 8, mapName: "exodus-150", creator: "Admin", private: false, id: "demo-exodus-150" },
                        { name: "Space Adv. 20 VICTORY", players: 1, capacity: 8, mapName: "space-adv-20", creator: "Admin", private: false, id: "demo-space-adv-20" },
                        { name: "Inferno 25", players: 2, capacity: 8, mapName: "inferno-25", creator: "Admin", private: false, id: "demo-inferno-25" },
                        { name: "Nightmare 20", players: 2, capacity: 8, mapName: "nightmare-20", creator: "Admin", private: false, id: "demo-nightmare-20" },
                        { name: "Private Test", players: 0, capacity: 4, mapName: "Underworld", creator: "Tester", private: "1234", id: "demo-2" }
                    ]
                });
                break;
            }
            case "createGame": {
                // Respond with a join message so the UI transitions into game mode.
                sendBack({ e: "join", m: 0, i: { map: { size: [16, 9], objects: [] }, powers: [], states: { players: {}, infos: { id: "0" } } } });
                break;
            }
            case "join": {
                // Provide a minimal but valid game state so the client can render the player.
                sendBack({
                    e: "join",
                    m: 0,
                    i: {
                        map: {
                            areaSize: { x: 16, y: 9 },
                            areaColor: [0, 0, 0],
                            backgroundColor: [0, 0, 0, 1],
                            objects: []
                        },
                        powers: [],
                        states: {
                            players: {
                                "0": {
                                    name: "Guest",
                                    color: [255, 255, 255],
                                    hat: "none",
                                    fuel: 100,
                                    pos: { x: 8, y: 4 },
                                    vel: { x: 0, y: 0 },
                                    radius: 3,
                                    states: [],
                                    gravDir: 0
                                }
                            },
                            infos: { id: "0", fuel: 100, oneCooldown: 0, twoCooldown: 0, oneHeat: 0, twoHeat: 0 }
                        }
                    }
                });
                break;
            }
            case "leave": {
                sendBack({ e: "leave" });
                break;
            }
            case "logout": {
                // Ensure the client can resolve logout, even in mock mode.
                sendBack({ e: "logout" });
                break;
            }
            default: {
                // Unknown message: ignore.
                break;
            }
        }
    }
    /**
     * Sends data using msgpack
     * @param {*} data 
     */
    send(data) {
        // If socket isn't open yet, queue the message until it is.
        if (this.ws.readyState !== this.ws.OPEN) {
            this.sendQueue.push(data);
            return;
        }

        this.ws.send(msgpack.encode(data));
        this.sendListeners.forEach(f => f(data));
    }
    /**
     * Listen for a message type
     * @param {string} type 
     * @param {function} listener 
     */
    on(type, listener) {
        if (this.messageListeners.hasOwnProperty(type)) this.messageListeners[type].push(listener);
        else this.messageListeners[type] = [listener];
    }
    /**
     * Listen for a message type
     * @param {string} type 
     * @param {function} listener 
     */
    once(type, listener) {
        if (this.messageOnceListeners.hasOwnProperty(type)) this.messageOnceListeners[type].push(listener);
        else this.messageOnceListeners[type] = [listener];
    }
    /**
     * @param {function} listener 
     */
    onOpen(listener) {
        this.openListeners.push(listener);
    }
    /**
     * @param {function} listener 
     */
    onClose(listener) {
        this.closeListeners.push(listener);
    }
    /**
     * @param {function} listener 
     */
    onSend(listener) {
        this.sendListeners.push(listener);
    }
}