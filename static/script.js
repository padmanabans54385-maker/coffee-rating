const state = {
    items: [],
};

const coffeeListEl = document.getElementById("coffee-list");
const totalVotesEl = document.getElementById("total-votes");
const leaderNameEl = document.getElementById("leader-name");

function sortItems(items) {
    return [...items].sort((a, b) => {
        if (b.votes !== a.votes) {
            return b.votes - a.votes;
        }
        return a.id - b.id;
    });
}

function renderSummary(sortedItems) {
    const totalVotes = sortedItems.reduce((sum, item) => sum + item.votes, 0);
    totalVotesEl.textContent = String(totalVotes);

    if (sortedItems.length === 0 || sortedItems[0].votes === 0) {
        leaderNameEl.textContent = "No votes yet";
        return;
    }

    const topVotes = sortedItems[0].votes;
    const leaders = sortedItems
        .filter((item) => item.votes === topVotes)
        .map((item) => item.name);
    leaderNameEl.textContent = leaders.join(" & ");
}

function renderItems() {
    const sorted = sortItems(state.items);
    const maxVotes = sorted.length > 0 ? sorted[0].votes : 0;

    renderSummary(sorted);
    coffeeListEl.innerHTML = "";

    sorted.forEach((item, index) => {
        const isLeader = maxVotes > 0 && item.votes === maxVotes;
        const li = document.createElement("li");
        li.className = isLeader ? "coffee-card is-leader" : "coffee-card";
        li.dataset.itemId = String(item.id);

        const rank = document.createElement("div");
        rank.className = "rank-badge";
        rank.textContent = `#${index + 1}`;

        const info = document.createElement("div");
        info.className = "coffee-info";

        const titleRow = document.createElement("div");
        titleRow.className = "coffee-title-row";

        const nameEl = document.createElement("h3");
        nameEl.className = "coffee-name";
        nameEl.textContent = item.name;
        titleRow.appendChild(nameEl);

        if (isLeader) {
            const leaderBadge = document.createElement("span");
            leaderBadge.className = "leader-badge";
            leaderBadge.textContent = "Leader";
            titleRow.appendChild(leaderBadge);
        }

        info.appendChild(titleRow);

        const actions = document.createElement("div");
        actions.className = "coffee-actions";

        const counter = document.createElement("div");
        counter.className = "vote-counter";

        const voteNum = document.createElement("span");
        voteNum.className = "vote-number";
        voteNum.textContent = String(item.votes);

        const voteLbl = document.createElement("span");
        voteLbl.className = "vote-label";
        voteLbl.textContent = item.votes === 1 ? "vote" : "votes";

        counter.appendChild(voteNum);
        counter.appendChild(voteLbl);

        const voteBtn = document.createElement("button");
        voteBtn.type = "button";
        voteBtn.className = "vote-btn";
        voteBtn.textContent = "Vote +1";
        voteBtn.setAttribute("aria-label", `Vote for ${item.name}`);
        voteBtn.addEventListener("click", () => castVote(item.id));

        actions.appendChild(counter);
        actions.appendChild(voteBtn);

        li.appendChild(rank);
        li.appendChild(info);
        li.appendChild(actions);
        coffeeListEl.appendChild(li);
    });
}

async function castVote(itemId) {
    try {
        const response = await fetch(`/items/${itemId}/vote`, {
            method: "POST",
        });
        if (!response.ok) {
            throw new Error(`Vote failed with status ${response.status}`);
        }

        const serverItem = await response.json();
        const existing = state.items.find((item) => item.id === serverItem.id);
        if (existing) {
            existing.votes = Math.max(existing.votes, serverItem.votes);
        } else {
            state.items.push(serverItem);
        }
        renderItems();
    } catch (err) {
        console.error(err);
    }
}

async function loadInitialData() {
    try {
        const response = await fetch("/items");
        if (!response.ok) {
            throw new Error("Failed to load coffees");
        }
        state.items = await response.json();
        renderItems();
    } catch (err) {
        console.error(err);
        coffeeListEl.innerHTML =
            '<li class="loading-state">Could not load coffees from server.</li>';
    }
}

loadInitialData();
