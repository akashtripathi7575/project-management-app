import assert from "node:assert/strict";
import { afterEach, before, test } from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "flowdesk-test-jwt-secret";
process.env.ARCJET_KEY = "ajkey_test";

let User;
let aj;
let authenticate;
let loginUser;
let loginSchema;
let registerSchema;

let originalFindById;
let originalFindOne;
let originalProtect;

before(async () => {
  ({ default: User } = await import("../models/user.js"));
  ({ default: aj } = await import("../libs/abuse-protection.js"));
  ({ default: authenticate } = await import("../middleware/auth.js"));
  ({ loginUser } = await import("../controllers/auth-controller.js"));
  ({ loginSchema, registerSchema } = await import("../libs/validate-schema.js"));

  originalFindById = User.findById;
  originalFindOne = User.findOne;
  originalProtect = aj.protect;
});

afterEach(() => {
  User.findById = originalFindById;
  User.findOne = originalFindOne;
  aj.protect = originalProtect;
});

const createResponse = () => ({
  statusCode: 200,
  body: undefined,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("registration and login schemas accept valid credentials", () => {
  assert.equal(
    registerSchema.safeParse({
      name: "FlowDesk User",
      email: "user@example.com",
      password: "password123",
    }).success,
    true,
  );

  assert.equal(
    loginSchema.safeParse({
      email: "user@example.com",
      password: "password123",
    }).success,
    true,
  );
});

test("registration schema rejects malformed input", () => {
  const result = registerSchema.safeParse({
    name: "F",
    email: "not-an-email",
    password: "short",
  });

  assert.equal(result.success, false);
});

test("login returns a signed JWT for valid credentials", async () => {
  const password = "password123";
  const user = {
    _id: "507f1f77bcf86cd799439011",
    name: "FlowDesk User",
    email: "user@example.com",
    password: await bcrypt.hash(password, 4),
    lastLogin: undefined,
    async save() {},
  };

  aj.protect = async () => ({
    conclusion: "ALLOW",
    isDenied: () => false,
    isErrored: () => false,
  });
  User.findOne = () => ({ select: async () => user });

  const response = createResponse();
  await loginUser(
    { body: { email: user.email, password } },
    response,
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.email, user.email);
  assert.equal(user.lastLogin instanceof Date, true);
  assert.equal(
    jwt.verify(response.body.token, process.env.JWT_SECRET).userId,
    user._id,
  );
});

test("login rejects an invalid password", async () => {
  const user = {
    _id: "507f1f77bcf86cd799439011",
    email: "user@example.com",
    password: await bcrypt.hash("correct-password", 4),
  };

  aj.protect = async () => ({
    conclusion: "ALLOW",
    isDenied: () => false,
    isErrored: () => false,
  });
  User.findOne = () => ({ select: async () => user });

  const response = createResponse();
  await loginUser(
    { body: { email: user.email, password: "wrong-password" } },
    response,
  );

  assert.equal(response.statusCode, 401);
  assert.equal(response.body.message, "Invalid email or password.");
});

test("authentication middleware rejects a request without a token", async () => {
  const response = createResponse();
  let nextCalled = false;

  await authenticate(
    { headers: {} },
    response,
    () => {
      nextCalled = true;
    },
  );

  assert.equal(response.statusCode, 401);
  assert.equal(nextCalled, false);
});

test("authentication middleware accepts a valid bearer token", async () => {
  const user = { _id: "507f1f77bcf86cd799439011" };
  const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET);
  User.findById = async () => user;

  const request = { headers: { authorization: `Bearer ${token}` } };
  const response = createResponse();
  let nextCalled = false;

  await authenticate(request, response, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(request.user, user);
});

test("authentication middleware rejects an expired token", async () => {
  const token = jwt.sign(
    { userId: "507f1f77bcf86cd799439011" },
    process.env.JWT_SECRET,
    { expiresIn: -1 },
  );
  const response = createResponse();

  await authenticate(
    { headers: { authorization: `Bearer ${token}` } },
    response,
    () => assert.fail("next should not be called for an expired token"),
  );

  assert.equal(response.statusCode, 401);
  assert.equal(response.body.message, "Token expired. Please sign in again.");
});
