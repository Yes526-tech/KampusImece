using System.Security.Claims;
using KampusImece.Data;
using KampusImece.Models.Entities;
using KampusImece.Models.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KampusImece.Controllers;

/// <summary>
/// Yetkili kişilerin (öğretim görevlisi, dekan vb.) açtığı etkinlikler.
/// Etkinlik açma yetkisi her istekte veritabanından doğrulanır.
/// </summary>
public class ActivitiesController : Controller
{
    private readonly AppDbContext _context;
    private readonly ILogger<ActivitiesController> _logger;

    public ActivitiesController(AppDbContext context, ILogger<ActivitiesController> logger)
    {
        _context = context;
        _logger = logger;
    }

    private Guid? CurrentUserId =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    private async Task<bool> CanOrganizeAsync()
    {
        var uid = CurrentUserId;
        if (uid == null) return false;
        return await _context.Users.AnyAsync(u => u.Id == uid && (u.IsCoordinator || u.CanOrganizeActivities));
    }

    private IQueryable<ActivityCardDto> CardQuery(Guid? uid) =>
        _context.CampusActivities.AsNoTracking().Select(a => new ActivityCardDto
        {
            Id = a.Id,
            Title = a.Title,
            Description = a.Description,
            LocationName = a.LocationName,
            ScheduledAt = a.ScheduledAt,
            Capacity = a.Capacity,
            ParticipantsCount = a.Participations.Count,
            FreeMealProvided = a.FreeMealProvided,
            MealDescription = a.MealDescription,
            IsCancelled = a.IsCancelled,
            OrganizerId = a.OrganizerId,
            OrganizerName = a.Organizer.FullName,
            OrganizerTitle = a.Organizer.AcademicTitle,
            IsJoined = uid != null && a.Participations.Any(p => p.UserId == uid)
        });

    [HttpGet]
    public async Task<IActionResult> Index()
    {
        var uid = CurrentUserId;
        var all = await CardQuery(uid).OrderBy(a => a.ScheduledAt).ToListAsync();
        var now = DateTime.Now;

        return View(new ActivityIndexViewModel
        {
            Upcoming = all.Where(a => a.ScheduledAt >= now).ToList(),
            Past = all.Where(a => a.ScheduledAt < now).OrderByDescending(a => a.ScheduledAt).Take(20).ToList(),
            CanOrganize = await CanOrganizeAsync()
        });
    }

    [HttpGet]
    public async Task<IActionResult> Details(Guid id)
    {
        var uid = CurrentUserId;
        var card = await CardQuery(uid).FirstOrDefaultAsync(a => a.Id == id);
        if (card == null) return NotFound();

        // Katılımcı isimleri yalnızca organizatöre / koordinatöre tam, diğerlerine sayı olarak gösterilir
        var canManage = uid != null && (card.OrganizerId == uid || User.IsInRole("Coordinator"));
        var names = canManage
            ? await _context.ActivityParticipations
                .Where(p => p.ActivityId == id)
                .OrderBy(p => p.JoinedAt)
                .Select(p => p.User.FullName)
                .ToListAsync()
            : new List<string>();

        return View(new ActivityDetailsViewModel { Activity = card, ParticipantNames = names, CanManage = canManage });
    }

    [HttpGet]
    [Authorize]
    public async Task<IActionResult> Create()
    {
        if (!await CanOrganizeAsync())
        {
            return RedirectToAction("AccessDenied", "Auth");
        }
        return View(new CreateActivityViewModel { ScheduledAt = DateTime.Now.AddDays(3).Date.AddHours(12) });
    }

    [HttpPost]
    [Authorize]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(CreateActivityViewModel model)
    {
        if (!await CanOrganizeAsync())
        {
            return RedirectToAction("AccessDenied", "Auth");
        }

        if (model.ScheduledAt.HasValue && model.ScheduledAt.Value < DateTime.Now)
        {
            ModelState.AddModelError(nameof(model.ScheduledAt), "Etkinlik tarihi geçmişte olamaz.");
        }
        if (model.FreeMealProvided && string.IsNullOrWhiteSpace(model.MealDescription))
        {
            ModelState.AddModelError(nameof(model.MealDescription), "Yemek verilecekse ne ikram edileceğini yazın.");
        }
        if (!ModelState.IsValid) return View(model);

        var activity = new CampusActivity
        {
            Id = Guid.NewGuid(),
            Title = model.Title.Trim(),
            Description = model.Description.Trim(),
            LocationName = model.LocationName.Trim(),
            ScheduledAt = model.ScheduledAt!.Value,
            Capacity = model.Capacity,
            FreeMealProvided = model.FreeMealProvided,
            MealDescription = model.FreeMealProvided ? model.MealDescription!.Trim() : null,
            OrganizerId = CurrentUserId!.Value
        };

        _context.CampusActivities.Add(activity);
        await _context.SaveChangesAsync();
        _logger.LogInformation("Etkinlik oluşturuldu: {ActivityId} by {UserId}", activity.Id, activity.OrganizerId);

        TempData["SuccessMessage"] = "Etkinlik yayınlandı.";
        return RedirectToAction(nameof(Details), new { id = activity.Id });
    }

    [HttpPost]
    [Authorize]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Join(Guid id)
    {
        var uid = CurrentUserId!.Value;
        var activity = await _context.CampusActivities
            .Include(a => a.Participations)
            .FirstOrDefaultAsync(a => a.Id == id);
        if (activity == null) return NotFound();

        if (activity.IsCancelled || activity.ScheduledAt < DateTime.Now)
        {
            TempData["ErrorMessage"] = "Bu etkinliğe artık katılım alınmıyor.";
        }
        else if (activity.Participations.Any(p => p.UserId == uid))
        {
            TempData["ErrorMessage"] = "Zaten bu etkinliğe katıldınız.";
        }
        else if (activity.Capacity.HasValue && activity.Participations.Count >= activity.Capacity.Value)
        {
            TempData["ErrorMessage"] = "Kontenjan dolu.";
        }
        else
        {
            _context.ActivityParticipations.Add(new ActivityParticipation { Id = Guid.NewGuid(), ActivityId = id, UserId = uid });
            try
            {
                await _context.SaveChangesAsync();
                TempData["SuccessMessage"] = "Katılımınız kaydedildi.";
            }
            catch (DbUpdateException)
            {
                TempData["ErrorMessage"] = "Zaten bu etkinliğe katıldınız.";
            }
        }

        return RedirectToAction(nameof(Details), new { id });
    }

    [HttpPost]
    [Authorize]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Leave(Guid id)
    {
        var uid = CurrentUserId!.Value;
        var p = await _context.ActivityParticipations.FirstOrDefaultAsync(x => x.ActivityId == id && x.UserId == uid);
        if (p != null)
        {
            _context.ActivityParticipations.Remove(p);
            await _context.SaveChangesAsync();
            TempData["SuccessMessage"] = "Katılımınız iptal edildi.";
        }
        return RedirectToAction(nameof(Details), new { id });
    }

    [HttpPost]
    [Authorize]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Cancel(Guid id)
    {
        var activity = await _context.CampusActivities.FirstOrDefaultAsync(a => a.Id == id);
        if (activity == null) return NotFound();
        if (activity.OrganizerId != CurrentUserId && !User.IsInRole("Coordinator")) return Forbid();

        activity.IsCancelled = true;
        await _context.SaveChangesAsync();
        TempData["SuccessMessage"] = "Etkinlik iptal edildi.";
        return RedirectToAction(nameof(Details), new { id });
    }

    [HttpPost]
    [Authorize]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Delete(Guid id)
    {
        var activity = await _context.CampusActivities.FirstOrDefaultAsync(a => a.Id == id);
        if (activity == null) return NotFound();
        if (activity.OrganizerId != CurrentUserId && !User.IsInRole("Coordinator")) return Forbid();

        _context.CampusActivities.Remove(activity);
        await _context.SaveChangesAsync();
        TempData["SuccessMessage"] = "Etkinlik silindi.";
        return RedirectToAction(nameof(Index));
    }
}
