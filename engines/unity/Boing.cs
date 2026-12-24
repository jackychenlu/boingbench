// @header
// The maths of the jump, the squash, the shake and the hit-stop. It knows nothing about Unity.
// Once per physics step: dt = Tick(step), rise = Move(dt, ...), then along = Run(dt, axis).
// When something is hit: Hit().
using System;

[Serializable]
public class Boing
{
    // Jump
    public float jumpHeight = 3.2f; // @unit
    public float riseTime = 0.34f; // seconds from the floor to the top
    public float fallBoost = 1.8f; // gravity on the way down, compared with the way up
    public float cutBoost = 3f; // gravity on the way up once the button is released
    public float coyote = 0.08f; // seconds you can still jump after leaving a ledge
    public float buffer = 0.1f; // seconds a press is remembered before landing
    public float maxFall = 22f; // @unit per second
    // Run
    public float runSpeed = 8f; // @unit per second
    public float runUp = 0.08f; // seconds from standing to full speed
    public float runStop = 0.06f; // seconds from full speed to standing
    public float airControl = 0.8f; // how much of that counts in the air, 0 is none
    // Squash and stretch
    public float jumpStretch = 0.24f; // 0.24 means 24% taller at take-off
    public float landSquash = 0.3f; // 0.3 means 30% shorter on landing
    public float wobbleSpeed = 5f; // wobbles per second
    public float wobbleDamp = 0.45f; // near 0 keeps wobbling, near 1 stops at once
    // Shake
    public float shakeSize = 0.24f; // @unit
    public float shakeTilt = 1.5f; // degrees
    public float shakeSpeed = 16f; // shakes per second
    public float shakeTime = 0.26f; // seconds
    // Hit-stop
    public float stopTime = 0.07f; // seconds
    public float stopSpeed = 0f; // game speed meanwhile, 0 is a full freeze
    public float stopEase = 0.04f; // seconds to get back to full speed

    // Read these after Tick(), Move() and Run()
    public float TimeScale { get; private set; } = 1f;
    public float ShakeX { get; private set; }
    public float ShakeY { get; private set; }
    public float ShakeAngle { get; private set; }
    public float Velocity { get; private set; } // up is positive
    public float RunVelocity { get; private set; } // right is positive
    public float ScaleX { get; private set; } = 1f;
    public float ScaleY { get; private set; } = 1f;
    public bool Jumped { get; private set; }
    public bool Landed { get; private set; }

    const float Tau = 2f * MathF.PI;
    const float LongAgo = 99f;
    [NonSerialized] float stopAge = LongAgo;
    [NonSerialized] float shakeAge = LongAgo;
    [NonSerialized] float wobbleAge;
    [NonSerialized] float wobbleSize;
    [NonSerialized] float sincePress = LongAgo;
    [NonSerialized] float sinceFloor = LongAgo;
    [NonSerialized] bool wasGrounded = true;

    /// <summary>Call it when a blow lands. A hit during a freeze does not make the freeze longer.</summary>
    public void Hit()
    {
        if (stopAge >= stopTime - 0.0001f) stopAge = 0f;
        shakeAge = 0f;
    }

    /// <summary>Call it when the head touches a ceiling.</summary>
    public void BumpHead()
    {
        Velocity = MathF.Min(Velocity, 0f);
    }

    /// <summary>Call it when the side touches a wall: 1 for a wall on the right, -1 for one on the left.</summary>
    public void BumpWall(float side)
    {
        if (RunVelocity * side > 0f) RunVelocity = 0f;
    }

    /// <summary>Give it real seconds. Returns game seconds: fewer during a hit-stop, 0 in a full freeze.</summary>
    public float Tick(float dt)
    {
        float gameDt = dt;
        if (stopAge < stopTime + stopEase)
        {
            gameDt = StopClock(stopAge + dt) - StopClock(stopAge);
            stopAge += dt;
        }
        if (dt > 0f) TimeScale = gameDt / dt;

        ShakeX = ShakeY = ShakeAngle = 0f;
        if (shakeAge < shakeTime)
        {
            float left = 1f - shakeAge / shakeTime;
            float a = Tau * shakeSpeed * shakeAge;
            float size = shakeSize * left * left;
            ShakeX = size * (0.65f * MathF.Cos(a) + 0.35f * MathF.Cos(1.73f * a + 2f));
            ShakeY = size * (0.65f * MathF.Sin(1.21f * a + 1f) + 0.35f * MathF.Sin(0.83f * a));
            ShakeAngle = shakeTilt * left * left * MathF.Sin(0.9f * a + 2.5f);
            shakeAge += dt;
        }
        return gameDt;
    }

    /// <summary>Give it game seconds from Tick(). Returns how far to move up in this step.</summary>
    public float Move(float dt, bool onFloor, bool pressed, bool held)
    {
        Jumped = false;
        Landed = false;
        if (dt <= 0f) onFloor = wasGrounded; // frozen: nothing moved, so keep the last answer
        bool grounded = onFloor && Velocity <= 0f;
        if (grounded)
        {
            if (!wasGrounded)
            {
                Landed = true;
                Wobble(-landSquash * MathF.Min(1f, -Velocity / LandingSpeed()));
            }
            Velocity = 0f;
            sinceFloor = 0f;
        }
        wasGrounded = grounded;

        if (pressed) sincePress = 0f;
        // The 0.0001 keeps rounding from deciding when a window ends exactly on a step.
        if (sincePress <= buffer + 0.0001f && sinceFloor <= coyote + 0.0001f)
        {
            Jumped = true;
            Velocity = 2f * jumpHeight / riseTime;
            Wobble(jumpStretch);
            sincePress = LongAgo;
            sinceFloor = LongAgo;
            wasGrounded = false;
        }
        float rise = Fly(dt, held);

        float w = Tau * wobbleSpeed * wobbleAge;
        float fade = wobbleSize * MathF.Exp(-wobbleDamp * w);
        ScaleY = 1f + fade * MathF.Cos(w * MathF.Sqrt(1f - wobbleDamp * wobbleDamp));
        ScaleX = 1f / ScaleY;
        wobbleAge = MathF.Min(wobbleAge + dt, LongAgo);
        sincePress = MathF.Min(sincePress + dt, LongAgo);
        sinceFloor = MathF.Min(sinceFloor + dt, LongAgo);
        return rise;
    }

    // Exact for any step length. It splits the step where gravity changes, so the
    // jump is as high at 50 steps per second as it is at 144.
    float Fly(float dt, bool held)
    {
        float up = 2f * jumpHeight / (riseTime * riseTime);
        float down = up * fallBoost;
        float rise = 0f;
        if (Velocity > 0f)
        {
            float g = held ? up : up * cutBoost;
            float top = Velocity / g;
            float t = MathF.Min(dt, top);
            rise += Velocity * t - 0.5f * g * t * t;
            Velocity = dt >= top ? 0f : Velocity - g * t;
            dt -= t;
        }
        if (dt > 0f)
        {
            float t = MathF.Min(dt, MathF.Max(0f, (maxFall + Velocity) / down));
            rise += Velocity * t - 0.5f * down * t * t;
            Velocity -= down * t;
            rise += Velocity * (dt - t);
        }
        return rise;
    }

    /// <summary>Call it after Move(). Axis is -1 for left to 1 for right. Returns how far to move right in this step.</summary>
    public float Run(float dt, float axis)
    {
        float target = axis * runSpeed;
        float control = wasGrounded ? 1f : airControl;
        float along = 0f;
        // Exact for any step length too. Turning round has two parts: slow down, then speed up.
        for (int part = 0; part < 2 && dt > 0f && control > 0f && RunVelocity != target; part++)
        {
            bool back = RunVelocity * target <= 0f && RunVelocity != 0f;
            bool slowing = back || MathF.Abs(RunVelocity) > MathF.Abs(target);
            float goal = back ? 0f : target;
            float change = goal - RunVelocity;
            float time = (slowing ? runStop : runUp) / control * MathF.Abs(change) / runSpeed;
            if (time > dt)
            {
                float end = RunVelocity + change * dt / time;
                along += (RunVelocity + end) / 2f * dt;
                RunVelocity = end;
                return along;
            }
            along += (RunVelocity + goal) / 2f * time;
            RunVelocity = goal;
            dt -= time;
        }
        return along + RunVelocity * dt;
    }

    // The speed of a landing after a full jump on flat ground.
    float LandingSpeed()
    {
        float down = 2f * jumpHeight / (riseTime * riseTime) * fallBoost;
        return MathF.Min(maxFall, MathF.Sqrt(2f * down * jumpHeight));
    }

    // Game seconds that pass in the first t real seconds after a hit.
    float StopClock(float t)
    {
        float stopped = MathF.Min(t, stopTime);
        float easing = MathF.Min(MathF.Max(t - stopTime, 0f), stopEase);
        float after = MathF.Max(t - stopTime - stopEase, 0f);
        float clock = stopSpeed * (stopped + easing) + after;
        if (easing > 0f) clock += (1f - stopSpeed) * easing * easing / (2f * stopEase);
        return clock;
    }

    void Wobble(float size)
    {
        wobbleSize = size;
        wobbleAge = 0f;
    }
}
