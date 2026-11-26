import EventEmitter from 'node:events';
const myEmitter = new EventEmitter();
myEmitter.on("greet", (teacher) => {
    console.log(`class started by ${teacher}`);
});
myEmitter.on("exit", (teacher) => {
    console.log(`class finished by ${teacher}`);
});
myEmitter.on("game", (teacher) => {
    console.log(`Game is being played by ${teacher}`);
});
myEmitter.emit("greet", "chandrahas");
myEmitter.emit("exit", "chandrahas");
myEmitter.emit("game", "Amish");