(() => {
    const ids = new URLSearchParams(window.location.search).getAll("communityId");
    if (ids.length !== 1 || !/^[a-f0-9]{64}$/.test(ids[0])) return;

    const openButton = document.querySelector("#open-fameally");
    if (openButton) openButton.href = "fameally://open?communityId=" + ids[0];
})();
