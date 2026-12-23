export const registerClientListeners = (socket, queryClient) => {
    socket.off("newClient");
    socket.on("newClient", (client) => {
        queryClient.setQueryData(["Client"], (old) => {
            if (!old)
                return [client];
            return [...old, client];
        });
    });
    socket.off("deleteClient");
    socket.on("deleteClient", (client) => {
        queryClient.setQueryData(["Client"], (old) => {
            if (!old)
                return [];
            return old.filter((c) => c.id !== client.id);
        });
    });
    socket.off("editClient");
    socket.on("editClient", (client) => {
        queryClient.setQueryData(["Client"], (old) => {
            if (!old)
                return [];
            return old.map((c) => c.id === client.id
                ? {
                    ...c,
                    name: client.name
                }
                : c);
        });
    });
};
