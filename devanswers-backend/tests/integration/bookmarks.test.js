import { beforeEach, beforeAll, describe, it, expect } from "vitest";
import request from "supertest";
// Import setup to initialize MongoDB
import '../setup.js';
import app from "../../src/app.js";
import Question from "../../src/models/Question.js";
import Answer from "../../src/models/Answer.js";
import Tag from "../../src/models/Tag.js";
import Bookmark from "../../src/models/Bookmark.js";
import dotenv from "dotenv";
dotenv.config();

let mockUser;
let jwtToken;

beforeAll(async () => {
    ({ mockUser, jwtToken } = await createUserAndLogin());
});

async function createUserAndLogin(overrides = {}) {
    const email = overrides.email || `bookmarkuser+${Date.now()}-${Math.random()}@example.com`;
    const password = "password123";

    const userRes = await request(app)
        .post("/api/auth/register")
        .send({
            name: overrides.name || "Bookmark User",
            email,
            password,
            isAdmin: overrides.isAdmin || false,
        });

    const loginRes = await request(app)
        .post("/api/auth/login")
        .send({ email, password });

    return {
        mockUser: userRes.body.data,
        jwtToken: loginRes.body.data.token,
    };
}

async function createQuestion(author) {
    const tag = await new Tag({ name: `tag-${Date.now()}-${Math.random()}` }).save();
    const question = new Question({
        title: "Bookmark Test Question",
        description: "Testing bookmarks",
        tags: [tag._id],
        author: author || mockUser._id,
    });
    await question.save();
    return question;
}

describe("Bookmark API", () => {
    let question;

    beforeEach(async () => {
        await Bookmark.deleteMany({});
        await Question.deleteMany({});
        await Answer.deleteMany({});
        await Tag.deleteMany({});

        question = await createQuestion();
    });

    it("requires authentication to bookmark", async () => {
        const res = await request(app).post(`/api/questions/${question._id}/bookmark`);
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
    });

    it("saves a question, lists it, and reports its id", async () => {
        const saveRes = await request(app)
            .post(`/api/questions/${question._id}/bookmark`)
            .set("Authorization", `Bearer ${jwtToken}`);

        expect(saveRes.status).toBe(201);
        expect(saveRes.body.data).toMatchObject({ bookmarked: true });

        const listRes = await request(app)
            .get("/api/bookmarks")
            .set("Authorization", `Bearer ${jwtToken}`);

        expect(listRes.status).toBe(200);
        expect(listRes.body.data).toHaveLength(1);
        expect(listRes.body.data[0]._id).toBe(question._id.toString());
        expect(listRes.body.data[0]).toHaveProperty("answerCount");
        expect(listRes.body.data[0].author).toHaveProperty("name");

        const idsRes = await request(app)
            .get("/api/bookmarks/ids")
            .set("Authorization", `Bearer ${jwtToken}`);

        expect(idsRes.status).toBe(200);
        expect(idsRes.body.data).toEqual([question._id.toString()]);
    });

    it("unsaves a question", async () => {
        await request(app)
            .post(`/api/questions/${question._id}/bookmark`)
            .set("Authorization", `Bearer ${jwtToken}`);

        const removeRes = await request(app)
            .delete(`/api/questions/${question._id}/bookmark`)
            .set("Authorization", `Bearer ${jwtToken}`);

        expect(removeRes.status).toBe(200);
        expect(removeRes.body.data).toMatchObject({ bookmarked: false });

        const idsRes = await request(app)
            .get("/api/bookmarks/ids")
            .set("Authorization", `Bearer ${jwtToken}`);
        expect(idsRes.body.data).toEqual([]);
    });

    it("is idempotent on double-save and on removing a non-saved question", async () => {
        const url = `/api/questions/${question._id}/bookmark`;
        await request(app).post(url).set("Authorization", `Bearer ${jwtToken}`);
        await request(app).post(url).set("Authorization", `Bearer ${jwtToken}`);

        expect(await Bookmark.countDocuments({ question: question._id })).toBe(1);

        // removing twice does not error
        await request(app).delete(url).set("Authorization", `Bearer ${jwtToken}`);
        const secondRemove = await request(app)
            .delete(url)
            .set("Authorization", `Bearer ${jwtToken}`);
        expect(secondRemove.status).toBe(200);
    });

    it("keeps bookmarks per-user", async () => {
        await request(app)
            .post(`/api/questions/${question._id}/bookmark`)
            .set("Authorization", `Bearer ${jwtToken}`);

        const other = await createUserAndLogin();
        const otherIds = await request(app)
            .get("/api/bookmarks/ids")
            .set("Authorization", `Bearer ${other.jwtToken}`);

        expect(otherIds.body.data).toEqual([]);
    });

    it("returns 404 when bookmarking a non-existent question", async () => {
        const fakeId = "507f1f77bcf86cd799439011";
        const res = await request(app)
            .post(`/api/questions/${fakeId}/bookmark`)
            .set("Authorization", `Bearer ${jwtToken}`);

        expect(res.status).toBe(404);
        expect(res.body.success).toBe(false);
    });

    it("removes a question from saved lists when the question is deleted", async () => {
        await request(app)
            .post(`/api/questions/${question._id}/bookmark`)
            .set("Authorization", `Bearer ${jwtToken}`);

        await request(app)
            .delete(`/api/questions/${question._id}`)
            .set("Authorization", `Bearer ${jwtToken}`);

        expect(await Bookmark.countDocuments({ question: question._id })).toBe(0);

        const listRes = await request(app)
            .get("/api/bookmarks")
            .set("Authorization", `Bearer ${jwtToken}`);
        expect(listRes.body.data).toEqual([]);
    });
});
