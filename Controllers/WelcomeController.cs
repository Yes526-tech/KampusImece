using KampusImece.Data;
using KampusImece.Models.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KampusImece.Controllers;

/// <summary>
/// Girişten sonra gösterilen tanıtım (reklam) sayfası.
/// </summary>
[Authorize]
public class WelcomeController : Controller
{
    private readonly AppDbContext _context;

    public WelcomeController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> Index()
    {
        ViewBag.Volunteers = await _context.Users.CountAsync();
        ViewBag.Cleaned = await _context.CleanupEvents.CountAsync(e => e.Status == EventStatus.Completed);
        ViewBag.Activities = await _context.CampusActivities.CountAsync(a => !a.IsCancelled && a.ScheduledAt >= DateTime.Now);
        ViewBag.Joined = await _context.ActivityParticipations.CountAsync() + await _context.EventParticipations.CountAsync();
        return View();
    }
}
