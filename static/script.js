const STAR_LABELS = {
    1: "1 / 5 Stars — Not my cup",
    2: "2 / 5 Stars — Mild",
    3: "3 / 5 Stars — Good",
    4: "4 / 5 Stars — Great roast",
    5: "5 / 5 Stars — Barista favorite!",
};

const STAR_PATH =
    "M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z";

const state = {
    items: [],
    reviews: [],
    selectedRating: 0,
    hoverRating: 0,
};

const coffeeListEl = document.getElementById("coffee-list");
const totalVotesEl = document.getElementById("total-votes");
const leaderNameEl = document.getElementById("leader-name");
const reviewCoffeeSelect = document.getElementById("review-coffee");
const starPickerEl = document.getElementById("star-picker");
const starButtons = Array.from(starPickerEl.querySelectorAll(".star-btn"));
const starHintEl = document.getElementById("star-hint");
const reviewFormEl = document.getElementById("review-form");
const reviewCommentEl = document.getElementById("review-comment");
const reviewFeedbackEl = document.getElementById("review-feedback");
const reviewsListEl = document.getElementById("reviews-list");

function createStarSvg(filled) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("star-icon");
    if (filled) {
        svg.classList.add("filled");
    }

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", STAR_PATH);
    svg.appendChild(path);
    return svg;
}

function buildStarsRow(rating) {
    const wrapper = document.createElement("span");
    wrapper.className = "stars-inline";
    const rounded = Math.round(rating);
    for (let i = 1; i <= 5; i += 1) {
        wrapper.appendChild(createStarSvg(i <= rounded));
    }
    return wrapper;
}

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
    const leaders = sortedItems.filter((item) => item.votes === topVotes).map((item) => item.name);
    leaderNameEl.textContent = leaders.join(" & ");
}

function renderCoffeeSelect(items) {
    const previousValue = reviewCoffeeSelect.value;
    reviewCoffeeSelect.innerHTML = "";

    const byId = [...items].sort((a, b) => a.id - b.id);
    for (const item of byId) {
        const option = document.createElement("option");
        option.value = String(item.id);
        option.textContent = item.name;
        reviewCoffeeSelect.appendChild(option);
    }

    if (previousValue && byId.some((item) => String(item.id) === previousValue)) {
        reviewCoffeeSelect.value = previousValue;
    }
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
            leaderBadge.textContent = "★ Leader";
            titleRow.appendChild(leaderBadge);
        }

        const ratingRow = document.createElement("div");
        ratingRow.className = "coffee-rating-row";
        ratingRow.appendChild(buildStarsRow(item.avg_rating));

        const ratingText = document.createElement("span");
        ratingText.textContent =
            item.review_count > 0
                ? `${item.avg_rating.toFixed(1)} (${item.review_count} ${
                      item.review_count === 1 ? "review" : "reviews"
                  })`
                : "No reviews yet";
        ratingRow.appendChild(ratingText);

        const rateBtn = document.createElement("button");
        rateBtn.type = "button";
        rateBtn.className = "rate-link-btn";
        rateBtn.textContent = "Rate ★";
        rateBtn.addEventListener("click", () => {
            reviewCoffeeSelect.value = String(item.id);
            starButtons[0].focus();
            reviewFormEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
        ratingRow.appendChild(rateBtn);

        info.appendChild(titleRow);
        info.appendChild(ratingRow);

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

function renderReviews() {
    reviewsListEl.innerHTML = "";

    if (state.reviews.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-reviews";
        empty.textContent = "No star reviews yet. Be the first to rate a coffee!";
        reviewsListEl.appendChild(empty);
        return;
    }

    for (const review of state.reviews) {
        const li = document.createElement("li");
        li.className = "review-item";

        const header = document.createElement("div");
        header.className = "review-item-header";

        const coffeeName = document.createElement("span");
        coffeeName.className = "review-coffee-name";
        coffeeName.textContent = review.item_name;

        const stars = buildStarsRow(review.rating);
        stars.setAttribute("aria-label", `${review.rating} out of 5 stars`);

        header.appendChild(coffeeName);
        header.appendChild(stars);
        li.appendChild(header);

        if (review.comment) {
            const comment = document.createElement("p");
            comment.className = "review-comment";
            comment.textContent = review.comment;
            li.appendChild(comment);
        }

        reviewsListEl.appendChild(li);
    }
}

function updateStarPickerUI() {
    const activeLevel = state.hoverRating || state.selectedRating;
    for (const btn of starButtons) {
        const value = Number(btn.dataset.value);
        btn.classList.toggle("is-active", value <= state.selectedRating);
        btn.classList.toggle("is-hovered", state.hoverRating > 0 && value <= state.hoverRating);
        btn.setAttribute("aria-checked", String(value === state.selectedRating));
    }

    starHintEl.textContent = activeLevel ? STAR_LABELS[activeLevel] : "Select 1 to 5 stars";
}

function setFeedback(message, type) {
    reviewFeedbackEl.textContent = message;
    reviewFeedbackEl.className = type ? `feedback-msg is-${type}` : "feedback-msg";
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
            existing.avg_rating = serverItem.avg_rating;
            existing.review_count = serverItem.review_count;
        } else {
            state.items.push(serverItem);
        }
        renderItems();
    } catch (err) {
        console.error(err);
    }
}

async function submitReview(event) {
    event.preventDefault();
    setFeedback("", "");

    const itemId = Number(reviewCoffeeSelect.value);
    if (!itemId) {
        setFeedback("Please choose a coffee.", "error");
        return;
    }

    if (state.selectedRating < 1 || state.selectedRating > 5) {
        setFeedback("Please click 1 to 5 stars before submitting.", "error");
        return;
    }

    try {
        const response = await fetch(`/items/${itemId}/reviews`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                rating: state.selectedRating,
                comment: reviewCommentEl.value.trim(),
            }),
        });
        const data = await response.json();
        if (!response.ok) {
            setFeedback(data.error || "Could not save review.", "error");
            return;
        }

        const existing = state.items.find((item) => item.id === data.item.id);
        if (existing) {
            existing.avg_rating = data.item.avg_rating;
            existing.review_count = data.item.review_count;
        }

        state.reviews.unshift(data.review);
        state.selectedRating = 0;
        state.hoverRating = 0;
        reviewCommentEl.value = "";
        updateStarPickerUI();
        renderItems();
        renderReviews();
        setFeedback(`Saved your ${data.review.rating}-star review for ${data.review.item_name}!`, "success");
    } catch (err) {
        console.error(err);
        setFeedback("Network error while saving review.", "error");
    }
}

starButtons.forEach((btn) => {
    const value = Number(btn.dataset.value);

    btn.addEventListener("mouseenter", () => {
        state.hoverRating = value;
        updateStarPickerUI();
    });

    btn.addEventListener("click", () => {
        state.selectedRating = value;
        setFeedback("", "");
        updateStarPickerUI();
    });

    btn.addEventListener("keydown", (event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowUp") {
            event.preventDefault();
            const next = Math.min(5, value + 1);
            state.selectedRating = next;
            updateStarPickerUI();
            starButtons[next - 1].focus();
        } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
            event.preventDefault();
            const prev = Math.max(1, value - 1);
            state.selectedRating = prev;
            updateStarPickerUI();
            starButtons[prev - 1].focus();
        }
    });
});

starPickerEl.addEventListener("mouseleave", () => {
    state.hoverRating = 0;
    updateStarPickerUI();
});

reviewFormEl.addEventListener("submit", submitReview);

async function loadInitialData() {
    try {
        const [itemsRes, reviewsRes] = await Promise.all([fetch("/items"), fetch("/reviews")]);
        if (!itemsRes.ok || !reviewsRes.ok) {
            throw new Error("Failed to load initial data");
        }
        state.items = await itemsRes.json();
        state.reviews = await reviewsRes.json();
        renderCoffeeSelect(state.items);
        renderItems();
        renderReviews();
        updateStarPickerUI();
    } catch (err) {
        console.error(err);
        coffeeListEl.innerHTML = '<li class="loading-state">Could not load coffees from server.</li>';
    }
}

loadInitialData();
