import express from "express";
import {buildSchema} from "graphql";
import {createHandler} from "graphql-http/lib/use/express";
const app = express();
const users=[
    { id: "1", name: "Alice", roll: "Developer" },
    { id: "2", name: "Bob", roll: "Designer" },
];
const schema = buildSchema(`
  type User {
    id: ID!
    name: String!
    roll: String!
  }
    type Query {
    users: [User]
    user(id: ID!): User
  }
    type Mutation {
    addUser(name: String!, roll: String!): User
  }
`);
const resolvers = {
    users: () => users,
    user: ({ id }) => users.find(user => user.id === id),
    addUser: ({ name, roll }) => {
        const newUser = { id: String(users.length + 1), name, roll };
        users.push(newUser);
        return newUser;
    }
};
app.all("/graphql", createHandler({
    schema,
    rootValue: resolvers
}));
app.listen(8000, () => {
    console.log("GraphQL Server is running at http://localhost:8000/graphql");
});
